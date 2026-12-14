"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { hash } from "bcryptjs"
import { requireAdmin, requireAdminOrManager } from "@/lib/auth/require-admin"
import { prisma } from "@/lib/db/prisma"
import {
  createSpot,
  updateSpot,
  archiveSpot,
  restoreSpot,
  deleteSpot,
  getSpotDeletionImpact,
  type SpotDeletionImpact,
  assignManager,
  addSpotImage,
  deleteSpotImage,
  setCoverImage,
} from "@/lib/services/tourist-spots.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage } from "@/lib/services/storage.service"
import { touristSpotSchema } from "@/lib/validations/tourist-spot.schema"
import { getSpotFareRates, upsertSpotFareRates } from "@/lib/services/fare-rates.service"
import { replaceFeeSchedules } from "@/lib/services/fee-schedule.service"
import { feeScheduleSchema } from "@/lib/validations/fee-schedule.schema"
import { generateTempPassword } from "@/lib/utils/password"
import { sendManagerCredentialsEmail, type EmailStatus } from "@/lib/services/email.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createSpotAction(
  formData: unknown
): Promise<ActionResult<{
  id: string
  slug: string
  managerCredentials?: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" }
}>> {
  const session = await requireAdmin()
  const parsed = touristSpotSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const {
    newManagerName,
    newManagerEmail,
    newManagerPhone,
    sendManagerCredentials,
    managerId: assignedManagerId,
    ...spotData
  } = parsed.data

  let managerId = assignedManagerId ?? null
  let newManagerCredentials: { email: string; tempPassword: string } | null = null

  if (newManagerEmail) {
    const existing = await prisma.user.findUnique({ where: { email: newManagerEmail } })
    if (existing) {
      return { success: false, error: `A user with email ${newManagerEmail} already exists.` }
    }

    const tempPassword = generateTempPassword()
    const manager = await prisma.user.create({
      data: {
        name: newManagerName || newManagerEmail,
        email: newManagerEmail,
        phone: newManagerPhone || undefined,
        password: await hash(tempPassword, 12),
        mustChangePassword: true, // #326
        role: "MANAGER",
        status: "ACTIVE",
      },
    })
    managerId = manager.id
    newManagerCredentials = { email: newManagerEmail, tempPassword }
  }

  const spot = await createSpot({ ...spotData, managerId })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TouristSpot",
    entityId: spot.id,
    newValues: { name: spot.name, slug: spot.slug, managerId },
  })

  let emailStatus: EmailStatus = "not-requested"
  let emailError: string | undefined
  let emailDelivery: "accepted" | "delivered" | undefined
  if (newManagerCredentials && sendManagerCredentials) {
    const result = await sendManagerCredentialsEmail({
      to: newManagerCredentials.email,
      name: newManagerName || newManagerCredentials.email,
      tempPassword: newManagerCredentials.tempPassword,
      spotName: spot.name,
      establishmentType: "DESTINATION",
      address: spotData.address,
    })
    emailStatus = result.status
    emailError = result.error
    emailDelivery = result.delivery
  }
  const emailSent = emailStatus === "sent"

  revalidatePath("/admin/destinations")
  revalidatePath("/destinations")
  return {
    success: true,
    data: {
      id: spot.id,
      slug: spot.slug,
      managerCredentials: newManagerCredentials
        ? { ...newManagerCredentials, emailSent, emailStatus, emailError, emailDelivery }
        : undefined,
    },
  }
}

async function _updateSpotAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = touristSpotSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Strip the create-only "new manager account" fields — editing an existing
  // spot never creates a manager, and TouristSpot has no columns for these.
  const {
    newManagerName: _newManagerName,
    newManagerEmail: _newManagerEmail,
    newManagerPhone: _newManagerPhone,
    sendManagerCredentials: _sendManagerCredentials,
    ...spotData
  } = parsed.data

  await updateSpot(id, spotData)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TouristSpot",
    entityId: id,
    newValues: spotData as Record<string, unknown>,
  })
  revalidatePath("/admin/destinations")
  revalidatePath(`/admin/destinations/${id}`)
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

async function _archiveSpotAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await archiveSpot(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "ARCHIVE",
    entity: "TouristSpot",
    entityId: id,
  })
  revalidatePath("/admin/destinations")
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}


async function _restoreSpotAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await restoreSpot(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "RESTORE",
    entity: "TouristSpot",
    entityId: id,
  })
  revalidatePath("/admin/destinations")
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

// What a permanent delete would remove and keep, for the confirmation (#220)
async function _getSpotDeletionImpactAction(id: string): Promise<ActionResult<SpotDeletionImpact>> {
  await requireAdmin()
  const impact = await getSpotDeletionImpact(id)
  return impact ? { success: true, data: impact } : { success: false, error: "This tourist spot no longer exists." }
}

async function _deleteSpotAction(id: string, confirmName: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  try {
    const spot = await deleteSpot(id, typeof confirmName === "string" ? confirmName : "")
    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE",
      entity: "TouristSpot",
      entityId: id,
      newValues: { name: spot.name, slug: spot.slug, permanentlyDeleted: true, removed: spot.impact.removed, kept: spot.impact.kept, managerRemoved: spot.impact.manager?.removed ?? false },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete spot." }
  }
  revalidatePath("/admin/destinations")
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

async function _assignManagerAction(
  spotId: string,
  managerId: string | null
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await assignManager(spotId, managerId)
  await writeAuditLog({
    userId: session.user.id,
    action: managerId ? "ASSIGN" : "UNASSIGN",
    entity: "TouristSpot",
    entityId: spotId,
    newValues: { managerId },
  })
  revalidatePath("/admin/destinations")
  return { success: true, data: undefined }
}

async function _uploadSpotImageAction(
  spotId: string,
  formData: FormData
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdminOrManager()
  const file = formData.get("image")
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided." }
  }

  const { uploadImage } = await import("@/lib/services/storage.service")
  let uploaded: { url: string }
  try {
    uploaded = await uploadImage(file)
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }

  const image = await addSpotImage({
    spotId,
    url: uploaded.url,
    alt: file.name,
    isCover: false,
  })
  revalidatePath(`/admin/destinations/${spotId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

async function _addSpotImageUrlAction(
  spotId: string,
  url: string
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdminOrManager()
  const image = await addSpotImage({ spotId, url, alt: undefined, isCover: false })
  revalidatePath(`/admin/destinations/${spotId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

async function _deleteSpotImageAction(
  spotId: string,
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdminOrManager()
  await deleteSpotImage(spotId, imageId)
  await deleteImage(imageUrl)
  revalidatePath("/admin/destinations")
  return { success: true, data: undefined }
}

async function _setCoverImageAction(
  spotId: string,
  imageId: string
): Promise<ActionResult<void>> {
  await requireAdminOrManager()
  await setCoverImage(spotId, imageId)
  revalidatePath(`/admin/destinations/${spotId}/edit`)
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

const COTTAGE_KEYWORDS = ["cottage", "room", "hut", "kubo"]

async function _upsertAdminCottageRatesAction(
  spotId: string,
  cottageRates: { label: string; amount: number; description?: string }[]
): Promise<ActionResult<void>> {
  const session = await requireAdmin()

  // Preserve existing non-cottage fare rates (entrance fees, etc.)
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

  revalidatePath(`/admin/destinations/${spotId}/edit`)
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

async function _replaceFeeSchedulesAction(
  spotId: string,
  schedules: unknown[]
): Promise<ActionResult<void>> {
  const session = await requireAdmin()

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

  revalidatePath(`/admin/destinations/${spotId}/edit`)
  revalidatePath("/destinations")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createSpotAction = friendlyDbErrors(_createSpotAction)
export const updateSpotAction = friendlyDbErrors(_updateSpotAction)
export const archiveSpotAction = friendlyDbErrors(_archiveSpotAction)
export const restoreSpotAction = friendlyDbErrors(_restoreSpotAction)
export const deleteSpotAction = friendlyDbErrors(_deleteSpotAction)
export const getSpotDeletionImpactAction = friendlyDbErrors(_getSpotDeletionImpactAction)
export const assignManagerAction = friendlyDbErrors(_assignManagerAction)
export const uploadSpotImageAction = friendlyDbErrors(_uploadSpotImageAction)
export const addSpotImageUrlAction = friendlyDbErrors(_addSpotImageUrlAction)
export const deleteSpotImageAction = friendlyDbErrors(_deleteSpotImageAction)
export const setCoverImageAction = friendlyDbErrors(_setCoverImageAction)
export const upsertAdminCottageRatesAction = friendlyDbErrors(_upsertAdminCottageRatesAction)
export const replaceFeeSchedulesAction = friendlyDbErrors(_replaceFeeSchedulesAction)
