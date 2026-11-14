"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { submissionKey } from "@/lib/db/save-once"
import { highlightQuery } from "@/lib/utils/notification-links"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { createDiningFeedback } from "@/lib/services/dining-feedback.service"
import { notifyManagers } from "@/lib/services/notifications.service"
import { diningFeedbackSchema } from "@/lib/validations/dining-feedback.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

/**
 * Reviews can only be submitted from the establishment's QR code: the token
 * in /dining/review/<token> identifies the place, so a review can't be
 * posted for an establishment the visitor hasn't been to.
 */
async function _submitDiningFeedbackAction(
  reviewToken: string,
  formData: unknown,
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown
): Promise<ActionResult<{ id: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`dining-feedback:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for dining feedback submission", { ip })
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }

  if (!reviewToken || typeof reviewToken !== "string" || reviewToken.length > 64) {
    return { success: false, error: "This review link isn't valid. Please scan the QR code at the establishment." }
  }

  const dining = await prisma.diningEstablishment.findUnique({
    where: { reviewToken },
    select: { id: true, name: true, managerId: true },
  })
  if (!dining) {
    return { success: false, error: "This review link isn't valid. Please scan the QR code at the establishment." }
  }
  const diningId = dining.id

  const parsed = diningFeedbackSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const feedback = await createDiningFeedback({ diningId, ...parsed.data , submissionKey: submissionKey(key) })

  const isNegative = parsed.data.rating <= 2
  await notifyManagers(dining.managerId, {
    title: isNegative ? "Negative Dining Review Received" : "New Dining Review Received",
    message: `${parsed.data.visitorName ?? "A visitor"} left a ${parsed.data.rating}-star review for ${dining.name}. Pending approval.`,
    type: isNegative ? "WARNING" : "INFO",
    link: `/manager/dining/feedback${highlightQuery(feedback.id, { diningId })}`, // the manager handles it (#165)
  }, { once: true }) // submitted twice after a dropped connection → still one notification (#155)

  revalidatePath(`/dining`)
  return { success: true, data: { id: feedback.id } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const submitDiningFeedbackAction = friendlyDbErrors(_submitDiningFeedbackAction)
