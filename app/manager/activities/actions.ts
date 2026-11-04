"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
import { prisma } from "@/lib/db/prisma"
import { upsertOffering, updateOffering, deleteOffering, getOfferingById } from "@/lib/services/activity-offerings.service"
import { uploadImage, deleteImage } from "@/lib/services/storage.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { activityOfferingSchema } from "@/lib/validations/activity-offering.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

const NOT_YOURS = "You do not manage this tourist spot."

function revalidate(spotSlug?: string) {
  revalidatePath("/manager/activities")
  revalidatePath("/activities")
  if (spotSlug) revalidatePath(`/destinations/${spotSlug}`)
}

async function _uploadOfferingPhotoAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  await requireManager()
  const file = formData.get("image")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }
  try {
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }
}

/** Manager picks an official activity for their spot — never creates a new activity type. */
async function _addOfferingAction(spotId: string, formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  if (!(await verifySpotOwnership(spotId))) return { success: false, error: NOT_YOURS }
  const parsed = activityOfferingSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const activity = await prisma.activity.findUnique({ where: { id: parsed.data.activityId }, select: { isActive: true } })
  if (!activity?.isActive) return { success: false, error: "That activity isn't available. Choose one from the official list." }
  const exists = await prisma.activityOffering.findUnique({
    where: { activityId_spotId: { activityId: parsed.data.activityId, spotId } },
    select: { id: true },
  })
  if (exists) return { success: false, error: "Your spot already offers this activity — edit it instead." }

  const offering = await upsertOffering({ ...parsed.data, spotId, createdById: session.user.id })
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "ActivityOffering", entityId: offering.id, newValues: { activity: offering.activity.name, spot: offering.spot.name } })
  revalidate(offering.spot.slug)
  return { success: true, data: { id: offering.id } }
}

async function _updateOfferingAction(offeringId: string, formData: unknown): Promise<ActionResult> {
  const session = await requireManager()
  const current = await getOfferingById(offeringId)
  if (!current || !(await verifySpotOwnership(current.spotId))) return { success: false, error: NOT_YOURS }
  const parsed = activityOfferingSchema.omit({ activityId: true }).safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateOffering(offeringId, parsed.data)
  // Delete photos the manager removed from storage.
  const before = new Set([...current.photoUrls, ...(current.photoUrl ? [current.photoUrl] : [])])
  for (const url of before) if (!parsed.data.photoUrls.includes(url)) await deleteImage(url)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "ActivityOffering", entityId: offeringId, newValues: parsed.data as Record<string, unknown> })
  revalidate(current.spot.slug)
  return { success: true, data: undefined }
}

async function _removeOfferingAction(offeringId: string): Promise<ActionResult> {
  const session = await requireManager()
  const current = await getOfferingById(offeringId)
  if (!current || !(await verifySpotOwnership(current.spotId))) return { success: false, error: NOT_YOURS }
  const removed = await deleteOffering(offeringId)
  for (const url of new Set([...removed.photoUrls, ...(removed.photoUrl ? [removed.photoUrl] : [])])) await deleteImage(url)
  await writeAuditLog({ userId: session.user.id, action: "DELETE", entity: "ActivityOffering", entityId: offeringId, oldValues: { activity: current.activity.name } })
  revalidate(current.spot.slug)
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const uploadOfferingPhotoAction = friendlyDbErrors(_uploadOfferingPhotoAction)
export const addOfferingAction = friendlyDbErrors(_addOfferingAction)
export const updateOfferingAction = friendlyDbErrors(_updateOfferingAction)
export const removeOfferingAction = friendlyDbErrors(_removeOfferingAction)
