"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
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

async function _updateManagerSpotAction(
  spotId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifySpotOwnership(spotId)

  if (!owned) {
    return { success: false, error: "You do not manage this tourist spot." }
  }

  const parsed = managerSpotUpdateSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const spot = await updateSpot(spotId, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spotId,
    newValues: parsed.data as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  revalidatePath(`/destinations/${spot.slug}`)
  return { success: true, data: undefined }
}

const COTTAGE_KEYWORDS = ["cottage", "room", "hut", "kubo"]

async function _upsertManagerCottageRatesAction(
  spotId: string,
  cottageRates: { label: string; amount: number; description?: string }[]
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifySpotOwnership(spotId)
  if (!owned) return { success: false, error: "You do not manage this tourist spot." }

  // Preserve existing non-cottage fare rates (e.g., entrance fees)
  const existingRates = await getSpotFareRates(spotId)
  const nonCottageRates = existingRates.filter(
    (r) => !COTTAGE_KEYWORDS.some((k) => r.label.toLowerCase().includes(k))
  )

  await upsertSpotFareRates(spotId, [
    ...nonCottageRates.map((r) => ({ label: r.label, amount: r.amount, description: r.description ?? undefined })),
    ...cottageRates,
  ])
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spotId,
    newValues: { cottageRatesCount: cottageRates.length } as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  return { success: true, data: undefined }
}

async function _upsertManagerFeeSchedulesAction(
  spotId: string,
  schedules: unknown[]
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifySpotOwnership(spotId)
  if (!owned) return { success: false, error: "You do not manage this tourist spot." }

  const parsed = schedules.map((s) => feeScheduleSchema.safeParse(s))
  const firstError = parsed.find((p) => !p.success)
  if (firstError && !firstError.success) {
    return { success: false, error: firstError.error.issues[0].message }
  }

  const validSchedules = parsed.map((p) => (p as { success: true; data: ReturnType<typeof feeScheduleSchema.parse> }).data)
  await replaceFeeSchedules(spotId, validSchedules)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: spotId,
    newValues: { feeSchedulesCount: validSchedules.length } as Record<string, unknown>,
  })

  revalidatePath("/manager/spot")
  return { success: true, data: undefined }
}

// Re-export image actions (they already do admin check — for manager we use a wrapper)
async function _managerUploadImageAction(
  spotId: string,
  formData: FormData
): Promise<ActionResult<{ id: string; url: string }>> {
  const owned = await verifySpotOwnership(spotId)
  if (!owned) {
    return { success: false, error: "Unauthorized." }
  }
  return uploadSpotImageAction(spotId, formData)
}

async function _managerDeleteImageAction(
  imageId: string,
  imageUrl: string,
  spotId: string
): Promise<ActionResult<void>> {
  const owned = await verifySpotOwnership(spotId)
  if (!owned) {
    return { success: false, error: "Unauthorized." }
  }
  return deleteSpotImageAction(spotId, imageId, imageUrl)
}

async function _managerSetCoverAction(
  spotId: string,
  imageId: string
): Promise<ActionResult<void>> {
  const owned = await verifySpotOwnership(spotId)
  if (!owned) {
    return { success: false, error: "Unauthorized." }
  }
  return setCoverImageAction(spotId, imageId)
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const updateManagerSpotAction = friendlyDbErrors(_updateManagerSpotAction)
export const upsertManagerCottageRatesAction = friendlyDbErrors(_upsertManagerCottageRatesAction)
export const upsertManagerFeeSchedulesAction = friendlyDbErrors(_upsertManagerFeeSchedulesAction)
export const managerUploadImageAction = friendlyDbErrors(_managerUploadImageAction)
export const managerDeleteImageAction = friendlyDbErrors(_managerDeleteImageAction)
export const managerSetCoverAction = friendlyDbErrors(_managerSetCoverAction)
