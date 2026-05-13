import { prisma } from "@/lib/db/prisma"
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
  visitorName?: string
  source?: string
  userId?: string
}

export interface GetFeedbackParams {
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
  sentiment: true,
  visitorName: true,
  source: true,
  isApproved: true,
  isReviewed: true,
  createdAt: true,
  spot: { select: { id: true, name: true } },
} as const

export async function createFeedback(data: CreateFeedbackData) {
  const sentiment = calculateSentiment(data.rating)
  return prisma.feedback.create({
    data: {
      spotId: data.spotId,
      rating: data.rating,
      comment: data.comment,
      visitorName: data.visitorName,
      sentiment,
      source: data.source ?? "QR",
      userId: data.userId,
      isApproved: true,
    },
    select: FEEDBACK_SELECT,
  })
}

export async function getFeedback({
  spotId,
  search,
  rating,
  sentiment,
  dateFrom,
  dateTo,
  page = 1,
  pageSize = 20,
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

  return { feedback, total, totalPages: Math.ceil(total / pageSize) }
}

export async function markFeedbackReviewed(id: string) {
  return prisma.feedback.update({
    where: { id },
    data: { isReviewed: true },
    select: { id: true, isReviewed: true },
  })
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
