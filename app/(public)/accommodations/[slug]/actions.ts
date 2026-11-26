"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { reviewKeyForCheckIn } from "@/lib/services/check-in-review.service"
import { highlightQuery } from "@/lib/utils/notification-links"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { createAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { notifyManagers } from "@/lib/services/notifications.service"
import { accommodationFeedbackSchema } from "@/lib/validations/accommodation-feedback.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

/**
 * Reviews come only from the accommodation's QR code: the token in
 * /accommodations/review/<token> identifies the place, so a review can't be
 * posted for somewhere the guest hasn't stayed.
 */
async function _submitAccommodationFeedbackAction(
  reviewToken: string,
  formData: unknown,
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown,
  /** #325: the signed check-in this review belongs to */
  checkIn?: unknown
): Promise<ActionResult<{ id: string }>> {
  void key // #325: the review's key is its check-in's, so one check-in has one review
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`accommodation-feedback:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for accommodation feedback submission", { ip })
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }

  const invalid = "This review link isn't valid. Please scan the QR code at the accommodation."
  if (!reviewToken || typeof reviewToken !== "string" || reviewToken.length > 64) {
    return { success: false, error: invalid }
  }

  const accommodation = await prisma.accommodation.findUnique({
    where: { reviewToken },
    select: { id: true, name: true, managerId: true },
  })
  if (!accommodation) {
    return { success: false, error: invalid }
  }
  const accommodationId = accommodation.id

  const parsed = accommodationFeedbackSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // #325: only after a valid check-in at this accommodation, once per check-in
  const allowed = await reviewKeyForCheckIn(checkIn, "ACCOMMODATION", accommodationId)
  if ("error" in allowed) return { success: false, error: allowed.error }

  const feedback = await createAccommodationFeedback({ accommodationId, ...parsed.data, submissionKey: allowed.key })

  const isNegative = parsed.data.rating <= 2
  await notifyManagers(accommodation.managerId, {
    title: isNegative ? "Negative Accommodation Review Received" : "New Accommodation Review Received",
    message: `${parsed.data.visitorName ?? "A visitor"} left a ${parsed.data.rating}-star review for ${accommodation.name}. Pending approval.`,
    type: isNegative ? "WARNING" : "INFO",
    link: `/manager/accommodations/feedback${highlightQuery(feedback.id, { accommodationId })}`, // the manager handles it (#165)
  }, { once: true }) // submitted twice after a dropped connection → still one notification (#155)

  revalidatePath(`/accommodations`)
  return { success: true, data: { id: feedback.id } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const submitAccommodationFeedbackAction = friendlyDbErrors(_submitAccommodationFeedbackAction)
