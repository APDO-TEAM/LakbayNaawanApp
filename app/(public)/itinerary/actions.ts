"use server"

import { auth } from "@/lib/auth/auth"
import { generateItinerary, saveItinerary, recalculateItinerary, getAddableSpotOptions, getCustomPlanSpotOptions } from "@/lib/services/itinerary.service"
import { generateItinerarySchema, saveItinerarySchema, recalculateItinerarySchema } from "@/lib/validations/itinerary.schema"

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

export async function generateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof generateItinerary>>>> {
  const parsed = generateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await generateItinerary(parsed.data)
  return { success: true, data: itinerary }
}

export async function recalculateItineraryAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof recalculateItinerary>>>> {
  const parsed = recalculateItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const itinerary = await recalculateItinerary(parsed.data)
  return { success: true, data: itinerary }
}

export async function getAddableSpotsAction(): Promise<ActionResult<Awaited<ReturnType<typeof getAddableSpotOptions>>>> {
  const spots = await getAddableSpotOptions()
  return { success: true, data: spots }
}

export async function saveItineraryAction(
  formData: unknown
): Promise<ActionResult<{ id: string; shareToken: string }>> {
  const session = await auth()
  const userId = session?.user?.id ?? null

  const parsed = saveItinerarySchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const saved = await saveItinerary(parsed.data, userId)
  return { success: true, data: saved }
}

export async function getCustomPlanSpotsAction(): Promise<ActionResult<Awaited<ReturnType<typeof getCustomPlanSpotOptions>>>> {
  return { success: true, data: await getCustomPlanSpotOptions() }
}
