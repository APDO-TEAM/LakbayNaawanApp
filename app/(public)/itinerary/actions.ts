"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { generateItinerary, recalculateItinerary, getAddableSpotOptions, getCustomPlanSpotOptions } from "@/lib/services/itinerary.service"
import { generateItinerarySchema, recalculateItinerarySchema } from "@/lib/validations/itinerary.schema"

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

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const generateItineraryAction = friendlyDbErrors(_generateItineraryAction)
export const recalculateItineraryAction = friendlyDbErrors(_recalculateItineraryAction)
export const getAddableSpotsAction = friendlyDbErrors(_getAddableSpotsAction)
export const getCustomPlanSpotsAction = friendlyDbErrors(_getCustomPlanSpotsAction)
