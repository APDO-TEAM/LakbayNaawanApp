"use server"

import { headers } from "next/headers"
import { z } from "zod"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { shareEligible, getVisitorPlanSummaries, saveVisitorPlan, type VisitorPlanSummary, type VisitorSnapshot } from "@/lib/services/visitor-plans.service"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { ThemeWithoutDestinationsError, generateItinerary, sameDayProblem, recalculateItinerary, getAddableSpotOptions, getCustomPlanSpotOptions } from "@/lib/services/itinerary.service"
import { generateItinerarySchema, recalculateItinerarySchema, planFromSpotsSchema, previewThemeSchema, autoScheduleSchema } from "@/lib/validations/itinerary.schema"
import { planFromDayPicks, planFromSpots } from "@/lib/services/plan-from-spots.service"
import { manilaNow } from "@/lib/services/manila-now"
import { getPlannerOptions, readyMadeTripDetails, withRegisteredRide } from "@/lib/services/planner-options.service"

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

/** #407: a new or personalized plan can't start on a past date, nor today without enough time left */
const sameDay = async (it: Parameters<typeof sameDayProblem>[0]) => sameDayProblem(it, await manilaNow())

async function _generateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof generateItinerary>>>> {
  const parsed = generateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await generateItinerary(await withRegisteredRide(parsed.data))
  const problem = await sameDay(itinerary)
  if (problem) return { success: false, error: problem }
  return { success: true, data: itinerary }
}

async function _recalculateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof recalculateItinerary>>>> {
  const parsed = recalculateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await recalculateItinerary({ ...parsed.data, tripDetails: await withRegisteredRide(parsed.data.tripDetails) })
  if (parsed.data.replan) {
    const problem = await sameDay(itinerary)
    if (problem) return { success: false, error: problem }
  }
  return { success: true, data: itinerary }
}

async function _getAddableSpotsAction(): Promise<ActionResult<Awaited<ReturnType<typeof getAddableSpotOptions>>>> {
  const spots = await getAddableSpotOptions()
  return { success: true, data: spots }
}

async function _getCustomPlanSpotsAction(): Promise<ActionResult<Awaited<ReturnType<typeof getCustomPlanSpotOptions>>>> {
  return { success: true, data: await getCustomPlanSpotOptions() }
}

async function _getPlannerOptionsAction(): Promise<ActionResult<Awaited<ReturnType<typeof getPlannerOptions>>>> {
  return { success: true, data: await getPlannerOptions() }
}

// Ready-Made Itinerary (#162): a theme's prepared plan with default trip details — no questions asked
const READY_MADE_DAY_ONE_STOPS = 4

async function _previewThemeAction(input: unknown): Promise<ActionResult<{ itinerary: Awaited<ReturnType<typeof generateItinerary>>; tripDetails: ReturnType<typeof readyMadeTripDetails> }>> {
  const parsed = previewThemeSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const tripDetails = await withRegisteredRide({ ...readyMadeTripDetails(parsed.data.theme), ...parsed.data.tripDetails })
  let itinerary
  try {
    // #318: a Ready-Made itinerary's Day 1 has 4 tourist spots when enough are available
    itinerary = await generateItinerary(tripDetails, { firstDayStops: READY_MADE_DAY_ONE_STOPS })
  } catch (err) {
    if (err instanceof ThemeWithoutDestinationsError) return { success: false, error: err.message } // #213
    throw err
  }
  if (!itinerary.days.some((d) => d.timeline.some((e) => e.type === "STOP"))) return { success: false, error: "This theme has no available destinations right now. Please choose another theme." }
  if (parsed.data.priority) {
    // The theme picks the destinations; the Route Order Preference arranges them (#265)
    const spotIds = itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop.spot.id] : [])))
    const ordered = await planFromSpots({ spotIds, tripDetails, priority: parsed.data.priority })
    itinerary = { ...ordered, generationNotes: [...new Set([...ordered.generationNotes, ...itinerary.generationNotes])] }
  }
  const problem = await sameDay(itinerary)
  if (problem) return { success: false, error: problem }
  return { success: true, data: { itinerary, tripDetails } }
}

// Choose My Tourist Spots (#162): the visitor's spots in the order the route optimizer picks.
// Anyone may plan as many itineraries as they like — there are no accounts or sign-in (#241).
async function _planFromSpotsAction(input: unknown): Promise<ActionResult<{ itinerary: Awaited<ReturnType<typeof planFromSpots>> }>> {
  const parsed = planFromSpotsSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const tripDetails = await withRegisteredRide(parsed.data.tripDetails)
  const { schedule, accommodationId, dayPicks } = parsed.data
  const nights = accommodationId && tripDetails.includeAccommodation ? Array.from({ length: Math.max(0, tripDetails.numberOfDays - 1) }, (_, i) => ({ afterDayNumber: i + 1, accommodationId })) : []
  const itinerary = schedule?.length
    // The tourist's own schedule, kept as it is (#216)
    ? await recalculateItinerary({
        tripDetails,
        arrangement: schedule.filter((s) => parsed.data.spotIds.includes(s.spotId)).map((s) => ({ ...s, selectedActivityIds: [] })),
        mealSelections: [], accommodationSelections: nights,
      })
    // #317: the spots stay on the days the tourist chose them for
    : dayPicks?.some((d) => d.length)
      ? await planFromDayPicks({ dayPicks, tripDetails, priority: parsed.data.priority, accommodationSelections: nights })
      : await planFromSpots({ ...parsed.data, tripDetails })
  const problem = await sameDay(itinerary)
  if (problem) return { success: false, error: problem }
  return { success: true, data: { itinerary } }
}

// Auto Set Schedule (#216): spreads the chosen spots over the days with arrival times and visit
// lengths, using the same planner as the final itinerary. Nothing is saved and it never counts as a plan.
async function _autoScheduleAction(input: unknown): Promise<ActionResult<{ stops: { spotId: string; dayNumber: number; order: number; arrivalTime: string; durationMinutes: number }[]; notes: string[] }>> {
  const parsed = autoScheduleSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const { spotIds, priority, optimize, dayPicks } = parsed.data
  const tripDetails = await withRegisteredRide(parsed.data.tripDetails)
  const days = tripDetails.numberOfDays
  const per = Math.ceil(spotIds.length / days)
  const it = dayPicks?.some((d) => d.length)
    ? await planFromDayPicks({ dayPicks, tripDetails, priority }) // #317: each day keeps its own spots
    : optimize
    ? await planFromSpots({ spotIds, tripDetails, priority })
    : await recalculateItinerary({ tripDetails, arrangement: spotIds.map((spotId, i) => ({ spotId, dayNumber: Math.min(days, Math.floor(i / per) + 1), order: (i % per) + 1, selectedActivityIds: [] })), mealSelections: [], accommodationSelections: [] })
  const to24 = (t: string) => {
    const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
    if (!m) return "08:00"
    const h = (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)
    return `${String(h).padStart(2, "0")}:${m[2]}`
  }
  const stops = it.days.flatMap((d) => d.timeline.flatMap((e) => e.type === "STOP"
    ? [{ spotId: e.stop.spot.id, dayNumber: d.dayNumber, order: e.stop.order, arrivalTime: to24(e.stop.estimatedArrivalTime), durationMinutes: e.stop.estimatedDurationMinutes }]
    : []))
  const notes = it.generationNotes.filter((n) => /closes at|runs until|can't|fit/i.test(n))
  return { success: true, data: { stops, notes } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const generateItineraryAction = friendlyDbErrors(_generateItineraryAction)
export const recalculateItineraryAction = friendlyDbErrors(_recalculateItineraryAction)
export const getAddableSpotsAction = friendlyDbErrors(_getAddableSpotsAction)
export const getCustomPlanSpotsAction = friendlyDbErrors(_getCustomPlanSpotsAction)
export const getPlannerOptionsAction = friendlyDbErrors(_getPlannerOptionsAction)
export const previewThemeAction = friendlyDbErrors(_previewThemeAction)
export const planFromSpotsAction = friendlyDbErrors(_planFromSpotsAction)
export const autoScheduleAction = friendlyDbErrors(_autoScheduleAction)

// ── Saved itineraries without accounts (#241, #242) ──────────────────────────
const saveItinerarySchema = z.object({
  name: z.string().trim().min(1, "Give your itinerary a title").max(80, "Keep the title under 80 characters"),
  share: z.boolean().default(false),
  snapshot: z.object({ version: z.literal(1), itinerary: z.object({ status: z.literal("FINAL") }).passthrough() }).passthrough(),
})

async function _saveItineraryAction(input: unknown): Promise<ActionResult<{ key: string }>> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  if (!rateLimit(`save-itinerary:${ip}`, RATE_LIMITS.SAVE_ITINERARY).allowed) return { success: false, error: "Too many saves from this connection. Please wait a few minutes." }
  const parsed = saveItinerarySchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message === "Invalid input" ? "Finalize the itinerary before saving it." : parsed.error.issues[0].message }
  if (JSON.stringify(parsed.data.snapshot).length > 600_000) return { success: false, error: "This itinerary is too large to save." }
  const key = await saveVisitorPlan({ name: parsed.data.name, share: parsed.data.share, snapshot: parsed.data.snapshot as unknown as VisitorSnapshot })
  return { success: true, data: { key } }
}

// My Saved Itineraries: the summaries for the keys this browser keeps
async function _savedItinerariesAction(keys: unknown): Promise<ActionResult<VisitorPlanSummary[]>> {
  const list = Array.isArray(keys) ? keys.filter((k): k is string => typeof k === "string" && k.length <= 40).slice(0, 50) : []
  return { success: true, data: await getVisitorPlanSummaries(list) }
}

// #323: may this itinerary be shared? (the Save dialog asks; saving checks again)
async function _shareEligibilityAction(snapshot: unknown): Promise<ActionResult<boolean>> {
  if (!snapshot || typeof snapshot !== "object") return { success: true, data: false }
  return { success: true, data: await shareEligible(snapshot as VisitorSnapshot) }
}
export const shareEligibilityAction = friendlyDbErrors(_shareEligibilityAction)
export const saveItineraryAction = friendlyDbErrors(_saveItineraryAction)
export const savedItinerariesAction = friendlyDbErrors(_savedItinerariesAction)
