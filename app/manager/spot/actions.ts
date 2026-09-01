"use server"

import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot } from "@/lib/auth/ownership"
import { updateSpot } from "@/lib/services/tourist-spots.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { managerSpotUpdateSchema } from "@/lib/validations/feedback.schema"
import { getSpotFareRates, upsertSpotFareRates } from "@/lib/services/fare-rates.service"
import { replaceFeeSchedules } from "@/lib/services/fee-schedule.service"
import { feeScheduleSchema } from "@/lib/validations/fee-schedule.schema"
import {
  uploadSpotImageAction,
  deleteSpotImageAction,
  setCoverImageAction,
} from "@/app/admin/(protected)/destinations/actions"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function updateManagerSpotAction(
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const spot = await getManagerSpot()

  if (!spot) {
    return { success: false, error: "No tourist spot assigned to your account." }
  }

  const parsed = managerSpotUpdateSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateSpot(spot.id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spot.id,
    newValues: parsed.data as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  revalidatePath(`/destinations/${spot.slug}`)
  return { success: true, data: undefined }
}

const COTTAGE_KEYWORDS = ["cottage", "room", "hut", "kubo"]

export async function upsertManagerCottageRatesAction(
  cottageRates: { label: string; amount: number; description?: string }[]
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const spot = await getManagerSpot()
  if (!spot) return { success: false, error: "No tourist spot assigned to your account." }

  // Preserve existing non-cottage fare rates (e.g., entrance fees)
  const existingRates = await getSpotFareRates(spot.id)
  const nonCottageRates = existingRates.filter(
    (r) => !COTTAGE_KEYWORDS.some((k) => r.label.toLowerCase().includes(k))
  )

  await upsertSpotFareRates(spot.id, [
    ...nonCottageRates.map((r) => ({ label: r.label, amount: r.amount, description: r.description ?? undefined })),
    ...cottageRates,
  ])
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spot.id,
    newValues: { cottageRatesCount: cottageRates.length } as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  revalidatePath(`/destinations/${spot.slug}`)
  return { success: true, data: undefined }
}

export async function upsertManagerFeeSchedulesAction(
  schedules: unknown[]
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const spot = await getManagerSpot()
  if (!spot) return { success: false, error: "No tourist spot assigned to your account." }

  const parsed = schedules.map((s) => feeScheduleSchema.safeParse(s))
  const firstError = parsed.find((p) => !p.success)
  if (firstError && !firstError.success) {
    return { success: false, error: firstError.error.issues[0].message }
  }

  const validSchedules = parsed.map((p) => (p as { success: true; data: ReturnType<typeof feeScheduleSchema.parse> }).data)
  await replaceFeeSchedules(spot.id, validSchedules)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spot.id,
    newValues: { feeSchedulesCount: validSchedules.length } as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  revalidatePath(`/destinations/${spot.slug}`)
  return { success: true, data: undefined }
}

// Re-export image actions (they already do admin check — for manager we use a wrapper)
export async function managerUploadImageAction(
  spotId: string,
  formData: FormData
): Promise<ActionResult<{ id: string; url: string }>> {
  const spot = await getManagerSpot()
  if (!spot || spot.id !== spotId) {
    return { success: false, error: "Unauthorized." }
  }
  return uploadSpotImageAction(spotId, formData)
}

export async function managerDeleteImageAction(
  imageId: string,
  imageUrl: string,
  spotId: string
): Promise<ActionResult<void>> {
  const spot = await getManagerSpot()
  if (!spot || spot.id !== spotId) {
    return { success: false, error: "Unauthorized." }
  }
  return deleteSpotImageAction(spotId, imageId, imageUrl)
}

export async function managerSetCoverAction(
  spotId: string,
  imageId: string
): Promise<ActionResult<void>> {
  const spot = await getManagerSpot()
  if (!spot || spot.id !== spotId) {
    return { success: false, error: "Unauthorized." }
  }
  return setCoverImageAction(spotId, imageId)
}
