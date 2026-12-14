import { prisma } from "@/lib/db/prisma"
import { saveOnce } from "@/lib/db/save-once"

// Naawan Tourism Feedback (#165): sent from the public homepage, seen only by admins.

export const FEEDBACK_TYPES = ["SUGGESTION", "COMMENDATION", "CONCERN"] as const
export type TourismFeedbackType = (typeof FEEDBACK_TYPES)[number]
export const FEEDBACK_TYPE_LABELS: Record<TourismFeedbackType, string> = { SUGGESTION: "Suggestion", COMMENDATION: "Commendation", CONCERN: "Concern" }

export async function createTourismFeedback(message: string, submissionKey?: string, extra: { rating?: number | null; feedbackType?: TourismFeedbackType | null } = {}) {
  return saveOnce(
    submissionKey,
    (key) => prisma.tourismFeedback.findUnique({ where: { submissionKey: key }, select: { id: true } }),
    () => prisma.tourismFeedback.create({ data: { message, submissionKey, rating: extra.rating ?? null, feedbackType: extra.feedbackType ?? null }, select: { id: true } })
  )
}

export async function getTourismFeedback({ search, page = 1, pageSize = 20 }: { search?: string; page?: number; pageSize?: number } = {}) {
  const where = search ? { message: { contains: search, mode: "insensitive" as const } } : {}
  const [items, total, unread] = await Promise.all([
    prisma.tourismFeedback.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.tourismFeedback.count({ where }),
    prisma.tourismFeedback.count({ where: { isRead: false } }),
  ])
  return { items, total, unread, totalPages: Math.ceil(total / pageSize) }
}

export async function markTourismFeedbackRead(ids: string[] | "ALL") {
  return prisma.tourismFeedback.updateMany({ where: ids === "ALL" ? { isRead: false } : { id: { in: ids } }, data: { isRead: true } })
}
