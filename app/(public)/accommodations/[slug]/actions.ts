"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { createAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { accommodationFeedbackSchema } from "@/lib/validations/accommodation-feedback.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function submitAccommodationFeedbackAction(
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`accommodation-feedback:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for accommodation feedback submission", { ip, accommodationId })
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }

  if (!accommodationId || typeof accommodationId !== "string" || accommodationId.length > 50) {
    return { success: false, error: "Invalid accommodation." }
  }

  const accommodation = await prisma.accommodation.findUnique({
    where: { id: accommodationId },
    select: { id: true, name: true, managerId: true },
  })
  if (!accommodation) {
    return { success: false, error: "This accommodation is not available." }
  }

  const parsed = accommodationFeedbackSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const feedback = await createAccommodationFeedback({ accommodationId, ...parsed.data })

  const isNegative = parsed.data.rating <= 2
  await notifyAdminsAndManager(accommodation.managerId, {
    title: isNegative ? "Negative Accommodation Review Received" : "New Accommodation Review Received",
    message: `${parsed.data.visitorName ?? "A visitor"} left a ${parsed.data.rating}-star review for ${accommodation.name}. Pending approval.`,
    type: isNegative ? "WARNING" : "INFO",
    link: `/admin/accommodation-feedback`,
  })

  revalidatePath(`/accommodations`)
  return { success: true, data: { id: feedback.id } }
}
