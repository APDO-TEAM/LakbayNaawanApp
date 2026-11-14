"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { headers } from "next/headers"
import { z } from "zod"
import { submissionKey } from "@/lib/db/save-once"
import { createTourismFeedback } from "@/lib/services/tourism-feedback.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

const schema = z.object({ message: z.string().trim().min(1, "Please write your feedback first.").max(2000, "Please keep it under 2,000 characters.") })

// "Share Your Feedback" on the homepage (#165): anyone, no sign-in; only admins see it.
async function _shareTourismFeedbackAction(formData: unknown, key?: unknown): Promise<ActionResult<void>> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  if (!rateLimit(`tourism-feedback:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION).allowed) {
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }
  const parsed = schema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const { record } = await createTourismFeedback(parsed.data.message, submissionKey(key))
  const preview = parsed.data.message.length > 120 ? `${parsed.data.message.slice(0, 117)}…` : parsed.data.message
  await notifyAdminsAndManager(null, {
    title: "New Naawan Tourism Feedback",
    message: preview,
    type: "INFO",
    link: `/admin/tourism-feedback?highlight=${record.id}#tf-${record.id}`,
  }, { once: true }).catch((err) => console.error("[tourism-feedback] failed to notify admins", err))
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const shareTourismFeedbackAction = friendlyDbErrors(_shareTourismFeedbackAction)
