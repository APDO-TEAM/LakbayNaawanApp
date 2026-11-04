import { prisma } from "@/lib/db/prisma"
import { saveOnce } from "@/lib/db/save-once"
import type { FeedbackSentiment } from "@prisma/client"

function calculateSentiment(rating: number): FeedbackSentiment {
  if (rating >= 4) return "POSITIVE"
  if (rating === 3) return "NEUTRAL"
  return "NEGATIVE"
}

export interface CreateAccommodationFeedbackData {
  accommodationId: string
  rating: number
  comment?: string
  photoUrls?: string[]
  visitorName?: string
  userId?: string
  /** The form's submission key, so it's saved once (#155). */
  submissionKey?: string
}

export interface GetAccommodationFeedbackParams {
  /** A review opened from a notification: shown even when it isn't on this page (Revision Report v4 §6). */
  pinId?: string
  accommodationId?: string
  search?: string
  rating?: number | "ALL"
  sentiment?: FeedbackSentiment | "ALL"
  page?: number
  pageSize?: number
  /** Public pages show moderated reviews only. */
  approvedOnly?: boolean
}

const ACCOMMODATION_FEEDBACK_SELECT = {
  id: true,
  accommodationId: true,
  rating: true,
  comment: true,
  photoUrls: true,
  sentiment: true,
  visitorName: true,
  isApproved: true,
  isReviewed: true,
  managerReply: true,
  repliedAt: true,
  createdAt: true,
  accommodation: { select: { id: true, name: true } },
} as const

async function recomputeAccommodationRating(accommodationId: string): Promise<void> {
  const agg = await prisma.accommodationFeedback.aggregate({
    where: { accommodationId, isApproved: true },
    _avg: { rating: true },
    _count: { id: true },
  })

  await prisma.accommodation.update({
    where: { id: accommodationId },
    data: {
      rating: Math.round((agg._avg.rating ?? 0) * 10) / 10,
      reviewCount: agg._count.id,
    },
  })
}

// Accommodation reviews require admin/manager approval before they're shown
// publicly (unlike TouristSpot Feedback, which is auto-approved) — mirrors
// the same moderated-review pattern used for DiningFeedback.
export async function createAccommodationFeedback(data: CreateAccommodationFeedbackData) {
  const sentiment = calculateSentiment(data.rating)

  const { record, alreadySaved } = await saveOnce(
    data.submissionKey,
    (key) => prisma.accommodationFeedback.findUnique({ where: { submissionKey: key }, select: ACCOMMODATION_FEEDBACK_SELECT }),
    () => prisma.accommodationFeedback.create({
    data: {
      submissionKey: data.submissionKey,
      accommodationId: data.accommodationId,
      rating: data.rating,
      comment: data.comment,
      photoUrls: data.photoUrls ?? [],
      visitorName: data.visitorName,
      sentiment,
      userId: data.userId,
      isApproved: false,
    },
    select: ACCOMMODATION_FEEDBACK_SELECT,
  }))
  return Object.assign(record, { alreadySaved })
}

export async function getAccommodationFeedback({
  accommodationId,
  search,
  rating,
  sentiment,
  page = 1,
  pageSize = 20,
  approvedOnly = false,
  pinId,
}: GetAccommodationFeedbackParams = {}) {
  const where = {
    AND: [
      accommodationId ? { accommodationId } : {},
      approvedOnly ? { isApproved: true } : {},
      search
        ? {
            OR: [
              { visitorName: { contains: search, mode: "insensitive" as const } },
              { comment: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      rating && rating !== "ALL" ? { rating: Number(rating) } : {},
      sentiment && sentiment !== "ALL" ? { sentiment } : {},
    ],
  }

  const [feedback, total] = await Promise.all([
    prisma.accommodationFeedback.findMany({
      where,
      select: ACCOMMODATION_FEEDBACK_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.accommodationFeedback.count({ where }),
  ])

  // Older reviews opened from a notification may be on a later page (or removed)
  let pinMissing = false
  if (pinId && !feedback.some((f) => f.id === pinId)) {
    const pinned = await prisma.accommodationFeedback.findFirst({ where: { AND: [where, { id: pinId }] }, select: ACCOMMODATION_FEEDBACK_SELECT })
    if (pinned) feedback.unshift(pinned)
    else pinMissing = true
  }

  return { feedback, total, totalPages: Math.ceil(total / pageSize), pinMissing }
}

export async function setAccommodationFeedbackApproval(id: string, isApproved: boolean) {
  const updated = await prisma.accommodationFeedback.update({
    where: { id },
    data: { isApproved },
    select: { id: true, accommodationId: true, isApproved: true },
  })
  await recomputeAccommodationRating(updated.accommodationId)
  return updated
}

export async function markAccommodationFeedbackReviewed(id: string) {
  return prisma.accommodationFeedback.update({
    where: { id },
    data: { isReviewed: true },
    select: { id: true, isReviewed: true },
  })
}

export async function setAccommodationManagerReply(id: string, reply: string | null) {
  return prisma.accommodationFeedback.update({
    where: { id },
    data: {
      managerReply: reply,
      repliedAt: reply ? new Date() : null,
    },
    select: { id: true, managerReply: true, repliedAt: true },
  })
}
