"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
import { markFeedbackReviewed, setManagerReply } from "@/lib/services/feedback.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _markFeedbackReviewedAction(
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

async function _setManagerReplyAction(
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

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const markFeedbackReviewedAction = friendlyDbErrors(_markFeedbackReviewedAction)
export const setManagerReplyAction = friendlyDbErrors(_setManagerReplyAction)
