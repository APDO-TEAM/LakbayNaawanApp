"use server"

import { auth } from "@/lib/auth/auth"
import { generateItinerary, saveItinerary } from "@/lib/services/itinerary.service"
import { getAvailableDrivers } from "@/lib/services/driver.service"
import { generateItinerarySchema, saveItinerarySchema } from "@/lib/validations/itinerary.schema"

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

export async function getAvailableDriversAction(): Promise<
  ActionResult<Awaited<ReturnType<typeof getAvailableDrivers>>>
> {
  try {
    const drivers = await getAvailableDrivers()
    return { success: true, data: drivers }
  } catch {
    return { success: false, error: "Failed to load drivers" }
  }
}
