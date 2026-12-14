import { prisma } from "@/lib/db/prisma"
import { saveOnce } from "@/lib/db/save-once"
import type { FeedbackSentiment } from "@prisma/client"

function calculateSentiment(rating: number): FeedbackSentiment {
  if (rating >= 4) return "POSITIVE"
  if (rating === 3) return "NEUTRAL"
  return "NEGATIVE"
}

export interface CreateDiningFeedbackData {
  diningId: string
  rating: number
  comment?: string
  photoUrls?: string[]
  visitorName?: string
  userId?: string
  /** The form's submission key, so it's saved once (#155). */
  submissionKey?: string
}

export interface GetDiningFeedbackParams {
  /** A review opened from a notification: shown even when it isn't on this page (Revision Report v4 §6). */
  pinId?: string
  diningId?: string
  search?: string
  rating?: number | "ALL"
  sentiment?: FeedbackSentiment | "ALL"
  page?: number
  pageSize?: number
  /** Public pages show moderated reviews only. */
  approvedOnly?: boolean
}

const DINING_FEEDBACK_SELECT = {
  id: true,
  diningId: true,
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
  dining: { select: { id: true, name: true } },
} as const

async function recomputeDiningRating(diningId: string): Promise<void> {
  const agg = await prisma.diningFeedback.aggregate({
    where: { diningId, isApproved: true },
    _avg: { rating: true },
    _count: { id: true },
  })

  await prisma.diningEstablishment.update({
    where: { id: diningId },
    data: {
      rating: Math.round((agg._avg.rating ?? 0) * 10) / 10,
      reviewCount: agg._count.id,
    },
  })
}

// Dining reviews require admin/manager approval before they're shown
// publicly (unlike TouristSpot Feedback, which is auto-approved) — the
// capstone revision asked for moderated dining reviews specifically.
export async function createDiningFeedback(data: CreateDiningFeedbackData) {
  const sentiment = calculateSentiment(data.rating)

  const { record, alreadySaved } = await saveOnce(
    data.submissionKey,
    (key) => prisma.diningFeedback.findUnique({ where: { submissionKey: key }, select: DINING_FEEDBACK_SELECT }),
    () => prisma.diningFeedback.create({
    data: {
      submissionKey: data.submissionKey,
      diningId: data.diningId,
      rating: data.rating,
      comment: data.comment,
      photoUrls: data.photoUrls ?? [],
      visitorName: data.visitorName,
      sentiment,
      userId: data.userId,
      isApproved: false,
    },
    select: DINING_FEEDBACK_SELECT,
  }))
  return Object.assign(record, { alreadySaved })
}

export async function getDiningFeedback({
  diningId,
  search,
  rating,
  sentiment,
  page = 1,
  pageSize = 20,
  approvedOnly = false,
  pinId,
}: GetDiningFeedbackParams = {}) {
  const where = {
    AND: [
      diningId ? { diningId } : {},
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
    prisma.diningFeedback.findMany({
      where,
      select: DINING_FEEDBACK_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.diningFeedback.count({ where }),
  ])

  // Older reviews opened from a notification may be on a later page (or removed)
  let pinMissing = false
  if (pinId && !feedback.some((f) => f.id === pinId)) {
    const pinned = await prisma.diningFeedback.findFirst({ where: { AND: [where, { id: pinId }] }, select: DINING_FEEDBACK_SELECT })
    if (pinned) feedback.unshift(pinned)
    else pinMissing = true
  }

  return { feedback, total, totalPages: Math.ceil(total / pageSize), pinMissing }
}

export async function setDiningFeedbackApproval(id: string, isApproved: boolean) {
  const updated = await prisma.diningFeedback.update({
    where: { id },
    data: { isApproved },
    select: { id: true, diningId: true, isApproved: true },
  })
  await recomputeDiningRating(updated.diningId)
  return updated
}

export async function markDiningFeedbackReviewed(id: string) {
  return prisma.diningFeedback.update({
    where: { id },
    data: { isReviewed: true },
    select: { id: true, isReviewed: true },
  })
}

export async function setDiningManagerReply(id: string, reply: string | null) {
  return prisma.diningFeedback.update({
    where: { id },
    data: {
      managerReply: reply,
      repliedAt: reply ? new Date() : null,
    },
    select: { id: true, managerReply: true, repliedAt: true },
  })
}
