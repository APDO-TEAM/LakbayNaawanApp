"use server"

import { highlightQuery } from "@/lib/utils/notification-links"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { createFeedback } from "@/lib/services/feedback.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { feedbackSchema, MAX_REVIEW_PHOTO_MB } from "@/lib/validations/feedback.schema"
import { uploadImage } from "@/lib/services/storage.service"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

/** An optional review photo (JPG/PNG/WebP, max 5 MB), stored before the review is submitted (Revision Report v3 §9.3). */
export async function uploadReviewPhotoAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  if (!rateLimit(`review-photo:${ip}`, RATE_LIMITS.REVIEW_PHOTO).allowed) {
    return { success: false, error: "Too many uploads from your location. Please try again later." }
  }
  const file = formData.get("file")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }
  if (file.size > MAX_REVIEW_PHOTO_MB * 1024 * 1024) return { success: false, error: `Each photo can be at most ${MAX_REVIEW_PHOTO_MB} MB.` }
  try {
    // uploadImage validates the type (JPG/PNG/WebP) before storing
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    logger.warn("Review photo upload failed", { error: err instanceof Error ? err.message : String(err) })
    return { success: false, error: err instanceof Error && err.message ? err.message : "Upload failed. Please try again." }
  }
}

export async function submitFeedbackAction(
  spotId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  // Rate limiting
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`feedback:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for feedback submission", { ip, spotId })
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }

  if (!spotId || typeof spotId !== "string" || spotId.length > 50) {
    return { success: false, error: "Invalid destination." }
  }

  const spot = await prisma.touristSpot.findUnique({
    where: { id: spotId },
    select: { id: true, name: true, status: true, managerId: true },
  })
  if (!spot || spot.status !== "PUBLISHED") {
    return { success: false, error: "This destination is not available." }
  }

  const parsed = feedbackSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const feedback = await createFeedback({
    spotId,
    ...parsed.data,
    source: "QR",
  })

  const isNegative = parsed.data.rating <= 2
  await notifyAdminsAndManager(spot.managerId, {
    title: isNegative ? "Negative Feedback Received" : "New Feedback Received",
    message: `${parsed.data.visitorName ?? "A visitor"} left a ${parsed.data.rating}-star review for ${spot.name}. Pending approval.`,
    type: isNegative ? "WARNING" : "INFO",
    link: `/admin/feedback${highlightQuery(feedback.id)}`,
  })

  revalidatePath(`/admin/feedback`)
  return { success: true, data: { id: feedback.id } }
}
