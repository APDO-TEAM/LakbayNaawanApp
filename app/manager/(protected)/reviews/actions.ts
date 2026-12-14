"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership, verifyDiningOwnership, verifyAccommodationOwnership } from "@/lib/auth/ownership"
import { setFeedbackApproval } from "@/lib/services/feedback.service"
import { setDiningFeedbackApproval } from "@/lib/services/dining-feedback.service"
import { setAccommodationFeedbackApproval } from "@/lib/services/accommodation-feedback.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export type ReviewKind = "SPOT" | "DINING" | "ACCOMMODATION"

// Establishment reviews are managed by that establishment's manager only (#165): Approve shows a
// review publicly, Hide takes it down. The review must belong to one of the manager's establishments.
async function _setReviewApprovalAction(kind: ReviewKind, id: string, approved: boolean): Promise<ActionResult<void>> {
  const session = await requireManager()
  const owned =
    kind === "SPOT" ? await prisma.feedback.findUnique({ where: { id }, select: { spotId: true } }).then((r) => r && verifySpotOwnership(r.spotId))
    : kind === "DINING" ? await prisma.diningFeedback.findUnique({ where: { id }, select: { diningId: true } }).then((r) => r && verifyDiningOwnership(r.diningId))
    : kind === "ACCOMMODATION" ? await prisma.accommodationFeedback.findUnique({ where: { id }, select: { accommodationId: true } }).then((r) => r && verifyAccommodationOwnership(r.accommodationId))
    : null
  if (!owned) return { success: false, error: "You can only manage reviews of your own establishments." }

  if (kind === "SPOT") await setFeedbackApproval(id, approved)
  else if (kind === "DINING") await setDiningFeedbackApproval(id, approved)
  else await setAccommodationFeedbackApproval(id, approved)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: kind === "SPOT" ? "Feedback" : kind === "DINING" ? "DiningFeedback" : "AccommodationFeedback",
    entityId: id,
    newValues: { isApproved: approved },
  })
  revalidatePath(kind === "SPOT" ? "/manager/feedback" : kind === "DINING" ? "/manager/dining/feedback" : "/manager/accommodations/feedback")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const setReviewApprovalAction = friendlyDbErrors(_setReviewApprovalAction)
