"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifyAccommodationOwnership } from "@/lib/auth/ownership"
import {
  updateAccommodation,
  addAccommodationImage,
  deleteAccommodationImage,
  setAccommodationCoverImage,
  createRoomType,
  updateRoomType,
  deleteRoomType,
} from "@/lib/services/accommodations.service"
import {
  markAccommodationFeedbackReviewed,
  setAccommodationManagerReply,
} from "@/lib/services/accommodation-feedback.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage, uploadImage } from "@/lib/services/storage.service"
import { managerAccommodationUpdateSchema } from "@/lib/validations/manager-establishment.schema"
import { roomTypeSchema } from "@/lib/validations/accommodation.schema"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _updateManagerAccommodationAction(
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "You do not manage this accommodation." }

  const parsed = managerAccommodationUpdateSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateAccommodation(accommodationId, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Accommodation",
    entityId: accommodationId,
    newValues: parsed.data as Record<string, unknown>,
  })

  revalidatePath("/manager/accommodations")
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

async function _managerUploadAccommodationImageAction(
  accommodationId: string,
  formData: FormData
): Promise<ActionResult<{ id: string; url: string }>> {
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  const file = formData.get("image")
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided." }
  }

  let uploaded: { url: string }
  try {
    uploaded = await uploadImage(file)
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }

  const image = await addAccommodationImage({ accommodationId, url: uploaded.url, alt: file.name, isCover: false })
  revalidatePath("/manager/accommodations")
  return { success: true, data: { id: image.id, url: image.url } }
}

async function _managerDeleteAccommodationImageAction(
  imageId: string,
  imageUrl: string,
  accommodationId: string
): Promise<ActionResult<void>> {
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await deleteAccommodationImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/manager/accommodations")
  return { success: true, data: undefined }
}

async function _managerSetAccommodationCoverImageAction(
  accommodationId: string,
  imageId: string
): Promise<ActionResult<void>> {
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await setAccommodationCoverImage(accommodationId, imageId)
  revalidatePath("/manager/accommodations")
  return { success: true, data: undefined }
}

async function _managerCreateRoomTypeAction(
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  const parsed = roomTypeSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  const roomType = await createRoomType({ accommodationId, ...parsed.data })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "RoomType",
    entityId: roomType.id,
    newValues: { name: roomType.name, accommodationId },
  })
  revalidatePath("/manager/accommodations")
  return { success: true, data: { id: roomType.id } }
}

// The room must belong to the accommodation whose ownership was checked —
// otherwise any manager could edit another place's rooms by id.
async function roomInAccommodation(roomId: string, accommodationId: string) {
  return prisma.roomType.findFirst({ where: { id: roomId, accommodationId }, select: { id: true, imageUrls: true } })
}

async function _managerUploadRoomPhotoAction(accommodationId: string, formData: FormData): Promise<ActionResult<{ url: string }>> {
  await requireManager()
  if (!(await verifyAccommodationOwnership(accommodationId))) return { success: false, error: "Unauthorized." }
  const file = formData.get("image")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }
  try {
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }
}

async function _managerUpdateRoomTypeAction(
  id: string,
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }
  const room = await roomInAccommodation(id, accommodationId)
  if (!room) return { success: false, error: "Unauthorized." }

  const parsed = roomTypeSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  await updateRoomType(id, parsed.data)
  if (parsed.data.imageUrls) {
    for (const url of room.imageUrls.filter((u) => !parsed.data.imageUrls!.includes(u))) await deleteImage(url)
  }
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "RoomType",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/manager/accommodations")
  return { success: true, data: undefined }
}

async function _managerDeleteRoomTypeAction(
  id: string,
  accommodationId: string
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifyAccommodationOwnership(accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }
  const room = await roomInAccommodation(id, accommodationId)
  if (!room) return { success: false, error: "Unauthorized." }

  await deleteRoomType(id)
  for (const url of room.imageUrls) await deleteImage(url)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "RoomType",
    entityId: id,
  })
  revalidatePath("/manager/accommodations")
  return { success: true, data: undefined }
}

async function _markManagerAccommodationFeedbackReviewedAction(
  feedbackId: string
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const fb = await prisma.accommodationFeedback.findUnique({
    where: { id: feedbackId },
    select: { accommodationId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifyAccommodationOwnership(fb.accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await markAccommodationFeedbackReviewed(feedbackId)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "AccommodationFeedback",
    entityId: feedbackId,
    newValues: { isReviewed: true },
  })

  revalidatePath("/manager/accommodations/feedback")
  return { success: true, data: undefined }
}

async function _setManagerAccommodationReplyAction(
  feedbackId: string,
  reply: string | null
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const fb = await prisma.accommodationFeedback.findUnique({
    where: { id: feedbackId },
    select: { accommodationId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifyAccommodationOwnership(fb.accommodationId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await setAccommodationManagerReply(feedbackId, reply)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "AccommodationFeedback",
    entityId: feedbackId,
    newValues: { managerReply: reply },
  })

  revalidatePath("/manager/accommodations/feedback")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const updateManagerAccommodationAction = friendlyDbErrors(_updateManagerAccommodationAction)
export const managerUploadAccommodationImageAction = friendlyDbErrors(_managerUploadAccommodationImageAction)
export const managerDeleteAccommodationImageAction = friendlyDbErrors(_managerDeleteAccommodationImageAction)
export const managerSetAccommodationCoverImageAction = friendlyDbErrors(_managerSetAccommodationCoverImageAction)
export const managerCreateRoomTypeAction = friendlyDbErrors(_managerCreateRoomTypeAction)
export const managerUploadRoomPhotoAction = friendlyDbErrors(_managerUploadRoomPhotoAction)
export const managerUpdateRoomTypeAction = friendlyDbErrors(_managerUpdateRoomTypeAction)
export const managerDeleteRoomTypeAction = friendlyDbErrors(_managerDeleteRoomTypeAction)
export const markManagerAccommodationFeedbackReviewedAction = friendlyDbErrors(_markManagerAccommodationFeedbackReviewedAction)
export const setManagerAccommodationReplyAction = friendlyDbErrors(_setManagerAccommodationReplyAction)
