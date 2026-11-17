"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { generateItinerary, recalculateItinerary, getAddableSpotOptions, getCustomPlanSpotOptions } from "@/lib/services/itinerary.service"
import { generateItinerarySchema, recalculateItinerarySchema, planFromSpotsSchema, previewThemeSchema } from "@/lib/validations/itinerary.schema"
import { planFromSpots } from "@/lib/services/plan-from-spots.service"
import { getPlannerOptions, readyMadeTripDetails } from "@/lib/services/planner-options.service"

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

async function _generateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof generateItinerary>>>> {
  const parsed = generateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await generateItinerary(parsed.data)
  return { success: true, data: itinerary }
}

async function _recalculateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof recalculateItinerary>>>> {
  const parsed = recalculateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await recalculateItinerary(parsed.data)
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
  const itinerary = await generateItinerary(tripDetails)
  if (!itinerary.days.some((d) => d.timeline.some((e) => e.type === "STOP"))) return { success: false, error: "This theme has no available destinations right now. Please choose another theme." }
  return { success: true, data: { itinerary, tripDetails } }
}

// Choose My Tourist Spots (#162): the tourist's spots in the order the route optimizer picks
async function _planFromSpotsAction(input: unknown): Promise<ActionResult<Awaited<ReturnType<typeof planFromSpots>>>> {
  const parsed = planFromSpotsSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  return { success: true, data: await planFromSpots(parsed.data) }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const generateItineraryAction = friendlyDbErrors(_generateItineraryAction)
export const recalculateItineraryAction = friendlyDbErrors(_recalculateItineraryAction)
export const getAddableSpotsAction = friendlyDbErrors(_getAddableSpotsAction)
export const getCustomPlanSpotsAction = friendlyDbErrors(_getCustomPlanSpotsAction)
export const getPlannerOptionsAction = friendlyDbErrors(_getPlannerOptionsAction)
export const previewThemeAction = friendlyDbErrors(_previewThemeAction)
export const planFromSpotsAction = friendlyDbErrors(_planFromSpotsAction)
