import { prisma } from "@/lib/db/prisma"
import { highlightQuery } from "@/lib/utils/notification-links"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import type { FeedbackSentiment } from "@prisma/client"

export function calculateSentiment(rating: number): FeedbackSentiment {
  if (rating >= 4) return "POSITIVE"
  if (rating === 3) return "NEUTRAL"
  return "NEGATIVE"
}

export interface CreateFeedbackData {
  spotId: string
  rating: number
  comment?: string
  photoUrls?: string[]
  visitorName?: string
  source?: string
  userId?: string
}

export interface GetFeedbackParams {
  /** A review opened from a notification: shown even when it isn't on this page (Revision Report v4 §6). */
  pinId?: string
  spotId?: string
  search?: string
  rating?: number | "ALL"
  sentiment?: FeedbackSentiment | "ALL"
  dateFrom?: string
  dateTo?: string
  page?: number
  pageSize?: number
}

const FEEDBACK_SELECT = {
  id: true,
  spotId: true,
  rating: true,
  comment: true,
  photoUrls: true,
  sentiment: true,
  visitorName: true,
  source: true,
  isApproved: true,
  isReviewed: true,
  managerReply: true,
  repliedAt: true,
  createdAt: true,
  spot: { select: { id: true, name: true } },
} as const

export async function createFeedback(data: CreateFeedbackData) {
  const sentiment = calculateSentiment(data.rating)

  const feedback = await prisma.feedback.create({
    data: {
      spotId: data.spotId,
      rating: data.rating,
      comment: data.comment,
      photoUrls: data.photoUrls ?? [],
      visitorName: data.visitorName,
      sentiment,
      source: data.source ?? "QR",
      userId: data.userId,
      // Pending until a Manager/Admin approves it (Revision Report v3 §9.4)
      isApproved: false,
    },
    select: FEEDBACK_SELECT,
  })

  await recomputeSpotRating(data.spotId)

  // Notify admins + manager on negative feedback
  if (sentiment === "NEGATIVE") {
    const spot = await prisma.touristSpot.findUnique({
      where: { id: data.spotId },
      select: { name: true, managerId: true },
    })
    if (spot) {
      const reviewer = data.visitorName?.trim() || "Anonymous"
      await notifyAdminsAndManager(spot.managerId, {
        title: "Negative feedback received",
        message: `${spot.name} received a ${data.rating}-star review from ${reviewer}.`,
        type: "WARNING",
        link: `/admin/feedback${highlightQuery(feedback.id)}`,
      })
    }
  }

  return feedback
}

async function recomputeSpotRating(spotId: string): Promise<void> {
  const agg = await prisma.feedback.aggregate({
    where: { spotId, isApproved: true },
    _avg: { rating: true },
    _count: { id: true },
  })

  await prisma.touristSpot.update({
    where: { id: spotId },
    data: {
      rating: Math.round((agg._avg.rating ?? 0) * 10) / 10,
      reviewCount: agg._count.id,
    },
  })
}

export { recomputeSpotRating }

export async function getFeedback({
  spotId,
  search,
  rating,
  sentiment,
  dateFrom,
  dateTo,
  page = 1,
  pageSize = 20,
  pinId,
}: GetFeedbackParams = {}) {
  const where = {
    AND: [
      spotId ? { spotId } : {},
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
      dateFrom ? { createdAt: { gte: new Date(dateFrom) } } : {},
      dateTo ? { createdAt: { lte: new Date(dateTo + "T23:59:59") } } : {},
    ],
  }

  const [feedback, total] = await Promise.all([
    prisma.feedback.findMany({
      where,
      select: FEEDBACK_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.feedback.count({ where }),
  ])

  // Older reviews opened from a notification may be on a later page (or removed)
  let pinMissing = false
  if (pinId && !feedback.some((f) => f.id === pinId)) {
    const pinned = await prisma.feedback.findFirst({ where: { AND: [where, { id: pinId }] }, select: FEEDBACK_SELECT })
    if (pinned) feedback.unshift(pinned)
    else pinMissing = true
  }

  return { feedback, total, totalPages: Math.ceil(total / pageSize), pinMissing }
}

export async function markFeedbackReviewed(id: string) {
  return prisma.feedback.update({
    where: { id },
    data: { isReviewed: true },
    select: { id: true, isReviewed: true },
  })
}

export async function setManagerReply(id: string, reply: string | null) {
  return prisma.feedback.update({
    where: { id },
    data: {
      managerReply: reply,
      repliedAt: reply ? new Date() : null,
    },
    select: { id: true, managerReply: true, repliedAt: true },
  })
}

export async function setFeedbackApproval(id: string, isApproved: boolean) {
  const updated = await prisma.feedback.update({
    where: { id },
    data: { isApproved },
    select: { id: true, spotId: true, isApproved: true },
  })
  await recomputeSpotRating(updated.spotId)
  return updated
}

export async function getFeedbackStats(spotId: string) {
  const [total, avgRating, bySentiment] = await Promise.all([
    prisma.feedback.count({ where: { spotId } }),
    prisma.feedback.aggregate({
      where: { spotId },
      _avg: { rating: true },
    }),
    prisma.feedback.groupBy({
      by: ["sentiment"],
      where: { spotId },
      _count: { id: true },
    }),
  ])

  return {
    total,
    avgRating: avgRating._avg.rating ?? 0,
    bySentiment,
  }
}
