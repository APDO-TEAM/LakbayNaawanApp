"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifyDiningOwnership } from "@/lib/auth/ownership"
import {
  updateDining,
  addDiningImage,
  deleteDiningImage,
  setDiningCoverImage,
} from "@/lib/services/dining.service"
import {
  markDiningFeedbackReviewed,
  setDiningManagerReply,
} from "@/lib/services/dining-feedback.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage, uploadImage } from "@/lib/services/storage.service"
import { managerDiningUpdateSchema } from "@/lib/validations/manager-establishment.schema"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _updateManagerDiningAction(
  diningId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned = await verifyDiningOwnership(diningId)
  if (!owned) return { success: false, error: "You do not manage this dining establishment." }

  const parsed = managerDiningUpdateSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateDining(diningId, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningEstablishment",
    entityId: diningId,
    newValues: parsed.data as Record<string, unknown>,
  })

  revalidatePath("/manager/dining")
  // Public listing + details show the manager's hours and wait time (Revision Report v3 §8)
  revalidatePath("/dining", "layout")
  return { success: true, data: undefined }
}

async function _managerUploadDiningImageAction(
  diningId: string,
  formData: FormData,
  imageType: "GENERAL" | "MENU" = "GENERAL"
): Promise<ActionResult<{ id: string; url: string }>> {
  const owned = await verifyDiningOwnership(diningId)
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

  const image = await addDiningImage({ diningId, url: uploaded.url, alt: file.name, isCover: false, imageType })
  revalidatePath("/manager/dining")
  return { success: true, data: { id: image.id, url: image.url } }
}

async function _managerDeleteDiningImageAction(
  imageId: string,
  imageUrl: string,
  diningId: string
): Promise<ActionResult<void>> {
  const owned = await verifyDiningOwnership(diningId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await deleteDiningImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/manager/dining")
  return { success: true, data: undefined }
}

async function _managerSetDiningCoverImageAction(
  diningId: string,
  imageId: string
): Promise<ActionResult<void>> {
  const owned = await verifyDiningOwnership(diningId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await setDiningCoverImage(diningId, imageId)
  revalidatePath("/manager/dining")
  return { success: true, data: undefined }
}

async function _markManagerDiningFeedbackReviewedAction(
  feedbackId: string
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const fb = await prisma.diningFeedback.findUnique({
    where: { id: feedbackId },
    select: { diningId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifyDiningOwnership(fb.diningId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await markDiningFeedbackReviewed(feedbackId)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningFeedback",
    entityId: feedbackId,
    newValues: { isReviewed: true },
  })

  revalidatePath("/manager/dining/feedback")
  return { success: true, data: undefined }
}

async function _setManagerDiningReplyAction(
  feedbackId: string,
  reply: string | null
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const fb = await prisma.diningFeedback.findUnique({
    where: { id: feedbackId },
    select: { diningId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifyDiningOwnership(fb.diningId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await setDiningManagerReply(feedbackId, reply)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningFeedback",
    entityId: feedbackId,
    newValues: { managerReply: reply },
  })

  revalidatePath("/manager/dining/feedback")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const updateManagerDiningAction = friendlyDbErrors(_updateManagerDiningAction)
export const managerUploadDiningImageAction = friendlyDbErrors(_managerUploadDiningImageAction)
export const managerDeleteDiningImageAction = friendlyDbErrors(_managerDeleteDiningImageAction)
export const managerSetDiningCoverImageAction = friendlyDbErrors(_managerSetDiningCoverImageAction)
export const markManagerDiningFeedbackReviewedAction = friendlyDbErrors(_markManagerDiningFeedbackReviewedAction)
export const setManagerDiningReplyAction = friendlyDbErrors(_setManagerDiningReplyAction)
