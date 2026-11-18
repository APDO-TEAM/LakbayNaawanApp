"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { ThemeWithoutDestinationsError, generateItinerary, recalculateItinerary, getAddableSpotOptions, getCustomPlanSpotOptions } from "@/lib/services/itinerary.service"
import { generateItinerarySchema, recalculateItinerarySchema, planFromSpotsSchema, previewThemeSchema, autoScheduleSchema } from "@/lib/validations/itinerary.schema"
import { planFromSpots } from "@/lib/services/plan-from-spots.service"
import { getPlannerOptions, readyMadeTripDetails, withRegisteredRide } from "@/lib/services/planner-options.service"
import { checkPlanAllowed, claimGuestPlan, getAllowance, SIGN_IN_REQUIRED } from "@/lib/services/guest-plan-allowance"

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

async function _generateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof generateItinerary>>>> {
  const parsed = generateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await generateItinerary(await withRegisteredRide(parsed.data))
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
async function _previewThemeAction(input: unknown): Promise<ActionResult<{ itinerary: Awaited<ReturnType<typeof generateItinerary>>; tripDetails: ReturnType<typeof readyMadeTripDetails> }>> {
  const parsed = previewThemeSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const tripDetails = readyMadeTripDetails(parsed.data.theme)
  let itinerary
  try {
    itinerary = await generateItinerary(tripDetails)
  } catch (err) {
    if (err instanceof ThemeWithoutDestinationsError) return { success: false, error: err.message } // #213
    throw err
  }
  if (!itinerary.days.some((d) => d.timeline.some((e) => e.type === "STOP"))) return { success: false, error: "This theme has no available destinations right now. Please choose another theme." }
  return { success: true, data: { itinerary, tripDetails } }
}

// Choose My Tourist Spots (#162): the tourist's spots in the order the route optimizer picks.
// Guests get one plan; editing that plan (Optimize My Route, Personalize) passes its token.
async function _planFromSpotsAction(input: unknown): Promise<ActionResult<{ itinerary: Awaited<ReturnType<typeof planFromSpots>>; planToken: string | null }>> {
  const parsed = planFromSpotsSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const allowed = await checkPlanAllowed(parsed.data.editing)
  if (!allowed.ok) return { success: false, error: SIGN_IN_REQUIRED }
  const tripDetails = await withRegisteredRide(parsed.data.tripDetails)
  const { schedule, accommodationId } = parsed.data
  const nights = accommodationId && tripDetails.includeAccommodation ? Array.from({ length: Math.max(0, tripDetails.numberOfDays - 1) }, (_, i) => ({ afterDayNumber: i + 1, accommodationId })) : []
  const itinerary = schedule?.length
    // The tourist's own schedule, kept as it is (#216)
    ? await recalculateItinerary({
        tripDetails,
        arrangement: schedule.filter((s) => parsed.data.spotIds.includes(s.spotId)).map((s) => ({ ...s, selectedActivityIds: [] })),
        mealSelections: [], accommodationSelections: nights,
      })
    : await planFromSpots({ ...parsed.data, tripDetails })
  // Only a plan that was actually made uses the free allowance
  return { success: true, data: { itinerary, planToken: await claimGuestPlan(allowed.allowance) } }
}

// Auto Set Schedule (#216): spreads the chosen spots over the days with arrival times and visit
// lengths, using the same planner as the final itinerary. Nothing is saved and it never counts as a plan.
async function _autoScheduleAction(input: unknown): Promise<ActionResult<{ stops: { spotId: string; dayNumber: number; order: number; arrivalTime: string; durationMinutes: number }[]; notes: string[] }>> {
  const parsed = autoScheduleSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const { spotIds, priority, optimize } = parsed.data
  const tripDetails = await withRegisteredRide(parsed.data.tripDetails)
  const days = tripDetails.numberOfDays
  const per = Math.ceil(spotIds.length / days)
  const it = optimize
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

// "Use This Itinerary" on a ready-made preview: the guest's plan from now on (a preview alone never counts)
async function _claimReadyMadeAction(editing?: string | null): Promise<ActionResult<{ planToken: string | null }>> {
  const allowed = await checkPlanAllowed(typeof editing === "string" ? editing.slice(0, 40) : null)
  if (!allowed.ok) return { success: false, error: SIGN_IN_REQUIRED }
  return { success: true, data: { planToken: await claimGuestPlan(allowed.allowance) } }
}

// New Plan: may this visitor start another separate plan?
async function _canStartNewPlanAction(): Promise<ActionResult<{ allowed: boolean }>> {
  const a = await getAllowance()
  return { success: true, data: { allowed: a.signedIn || !a.usedBy } }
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
export const claimReadyMadeAction = friendlyDbErrors(_claimReadyMadeAction)
export const canStartNewPlanAction = friendlyDbErrors(_canStartNewPlanAction)
