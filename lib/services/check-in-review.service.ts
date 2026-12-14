import { prisma } from "@/lib/db/prisma"
import { checkInReviewKey, verifyCheckIn } from "@/lib/security/check-in-token"

export const NEEDS_CHECK_IN = "Please check in first: scan the QR code at the establishment and complete the check-in, then you can leave a review."
export const ALREADY_REVIEWED = "You've already submitted a review for this check-in. Thank you!"

/**
 * #325: a Tourist Spot or Accommodation review needs a valid check-in at that same place — the check-in
 * record exists, was for that kind of visit, and hasn't been reviewed yet for this service. Returns the
 * review's submission key (unique per check-in and service, so a second review can't be saved).
 */
export async function reviewKeyForCheckIn(token: unknown, kind: "SPOT" | "ACCOMMODATION", entityId: string): Promise<{ key: string } | { error: string }> {
  const c = verifyCheckIn(token)
  if (!c || (kind === "SPOT" ? c.spotId : c.accommodationId) !== entityId) return { error: NEEDS_CHECK_IN }
  const log = await prisma.visitorLog.findUnique({ where: { id: c.log }, select: { spotId: true, accommodationId: true, visitType: true } })
  const covers = kind === "SPOT" ? ["TOURIST_SPOT", "BOTH"] : ["ACCOMMODATION", "BOTH"]
  if (!log || (kind === "SPOT" ? log.spotId : log.accommodationId) !== entityId || !covers.includes(log.visitType)) return { error: NEEDS_CHECK_IN }
  const key = checkInReviewKey(c.log, kind)
  const existing = kind === "SPOT"
    ? await prisma.feedback.findUnique({ where: { submissionKey: key }, select: { id: true } })
    : await prisma.accommodationFeedback.findUnique({ where: { submissionKey: key }, select: { id: true } })
  if (existing) return { error: ALREADY_REVIEWED }
  return { key }
}
