"use server"

import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
import { markFeedbackReviewed, setManagerReply } from "@/lib/services/feedback.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function markFeedbackReviewedAction(
  feedbackId: string
): Promise<ActionResult<void>> {
  const session = await requireManager()

  // Verify the feedback belongs to manager's spot
  const fb = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { spotId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifySpotOwnership(fb.spotId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await markFeedbackReviewed(feedbackId)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Feedback",
    entityId: feedbackId,
    newValues: { isReviewed: true },
  })

  revalidatePath("/manager/feedback")
  return { success: true, data: undefined }
}

export async function setManagerReplyAction(
  feedbackId: string,
  reply: string | null
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const fb = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { spotId: true },
  })
  if (!fb) return { success: false, error: "Feedback not found." }

  const owned = await verifySpotOwnership(fb.spotId)
  if (!owned) return { success: false, error: "Unauthorized." }

  await setManagerReply(feedbackId, reply)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Feedback",
    entityId: feedbackId,
    newValues: { managerReply: reply },
  })

  revalidatePath("/manager/feedback")
  return { success: true, data: undefined }
}
