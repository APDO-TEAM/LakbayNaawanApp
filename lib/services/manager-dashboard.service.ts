import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import { getMonthBounds, getDemographicSummary } from "@/lib/services/reports.service"

type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE"

export interface DashboardReview {
  id: string
  visitorName: string | null
  rating: number
  comment: string | null
  sentiment: Sentiment
  createdAt: Date
  establishment: string
  href: string
}

/**
 * Everything on the Manager Dashboard, for every establishment the manager runs —
 * tourist spots, dining and accommodations (Revision Report v4 §8–9). Visitor data
 * covers spots and accommodations (dining has no check-in); reviews cover all three.
 */
export async function getManagerDashboard(managerId: string) {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const visitorWhere: Prisma.VisitorLogWhereInput = { OR: [{ spot: { managerId } }, { accommodation: { managerId } }] }
  const spotFb = { spot: { managerId } }
  const diningFb = { dining: { managerId } }
  const stayFb = { accommodation: { managerId } }

  const [
    totalLogs, monthlyLogs, monthlyHead, bySource, logTimes,
    spotAgg, diningAgg, stayAgg, sentimentRows,
    recentLogs, recentSpot, recentDining, recentStay, demographics,
  ] = await Promise.all([
    prisma.visitorLog.count({ where: visitorWhere }),
    prisma.visitorLog.count({ where: { ...visitorWhere, visitedAt: { gte: monthStart } } }),
    prisma.visitorLog.aggregate({ where: { ...visitorWhere, visitedAt: { gte: monthStart } }, _sum: { groupSize: true } }),
    prisma.visitorLog.groupBy({ by: ["source"], where: visitorWhere, _count: { id: true }, _sum: { groupSize: true } }),
    // Small per-manager volume: hour/day/month buckets are computed here in Manila time
    prisma.visitorLog.findMany({ where: visitorWhere, select: { visitedAt: true, groupSize: true } }),
    prisma.feedback.aggregate({ where: { ...spotFb, isApproved: true }, _count: { id: true }, _avg: { rating: true } }),
    prisma.diningFeedback.aggregate({ where: { ...diningFb, isApproved: true }, _count: { id: true }, _avg: { rating: true } }),
    prisma.accommodationFeedback.aggregate({ where: { ...stayFb, isApproved: true }, _count: { id: true }, _avg: { rating: true } }),
    Promise.all([
      prisma.feedback.groupBy({ by: ["sentiment"], where: spotFb, _count: { id: true } }),
      prisma.diningFeedback.groupBy({ by: ["sentiment"], where: diningFb, _count: { id: true } }),
      prisma.accommodationFeedback.groupBy({ by: ["sentiment"], where: stayFb, _count: { id: true } }),
    ]),
    prisma.visitorLog.findMany({
      where: visitorWhere, orderBy: { visitedAt: "desc" }, take: 5,
      select: { id: true, visitorName: true, groupSize: true, source: true, visitedAt: true, spot: { select: { name: true } }, accommodation: { select: { name: true } } },
    }),
    prisma.feedback.findMany({ where: spotFb, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, visitorName: true, rating: true, comment: true, sentiment: true, createdAt: true, spot: { select: { name: true } } } }),
    prisma.diningFeedback.findMany({ where: diningFb, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, visitorName: true, rating: true, comment: true, sentiment: true, createdAt: true, dining: { select: { name: true } } } }),
    prisma.accommodationFeedback.findMany({ where: stayFb, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, visitorName: true, rating: true, comment: true, sentiment: true, createdAt: true, accommodation: { select: { name: true } } } }),
    getDemographicSummary(undefined, undefined, visitorWhere),
  ])

  const sentiment = { POSITIVE: 0, NEUTRAL: 0, NEGATIVE: 0 } as Record<Sentiment, number>
  for (const rows of sentimentRows) for (const r of rows) sentiment[r.sentiment as Sentiment] += r._count.id

  const reviewCount = spotAgg._count.id + diningAgg._count.id + stayAgg._count.id
  const ratingSum = (spotAgg._avg.rating ?? 0) * spotAgg._count.id + (diningAgg._avg.rating ?? 0) * diningAgg._count.id + (stayAgg._avg.rating ?? 0) * stayAgg._count.id

  // Manila-time buckets for the trend and peak charts
  const manila = (d: Date) => new Date(d.toLocaleString("en-US", { timeZone: "Asia/Manila" }))
  const hours = Array.from({ length: 24 }, () => 0)
  const days = Array.from({ length: 7 }, () => 0)
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1)
    const { start, end } = getMonthBounds(d.getFullYear(), d.getMonth() + 1)
    return { month: d.toLocaleDateString("en-PH", { month: "short" }), start, end, visitors: 0, headcount: 0 }
  })
  for (const l of logTimes) {
    const t = manila(l.visitedAt)
    hours[t.getHours()]++
    days[t.getDay()]++
    const m = months.find((x) => l.visitedAt >= x.start && l.visitedAt <= x.end)
    if (m) { m.visitors++; m.headcount += l.groupSize }
  }
  const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  const reviews: DashboardReview[] = [
    ...recentSpot.map((r) => ({ ...r, sentiment: r.sentiment as Sentiment, establishment: r.spot.name, href: "/manager/feedback" })),
    ...recentDining.map((r) => ({ ...r, sentiment: r.sentiment as Sentiment, establishment: r.dining.name, href: "/manager/dining/feedback" })),
    ...recentStay.map((r) => ({ ...r, sentiment: r.sentiment as Sentiment, establishment: r.accommodation.name, href: "/manager/accommodations/feedback" })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5)

  const src = (s: string) => bySource.find((x) => x.source === s)
  return {
    totalLogs,
    monthlyLogs,
    monthlyHeadcount: monthlyHead._sum.groupSize ?? 0,
    source: {
      qr: src("QR")?._count.id ?? 0, qrHeadcount: src("QR")?._sum.groupSize ?? 0,
      manual: src("MANUAL")?._count.id ?? 0, manualHeadcount: src("MANUAL")?._sum.groupSize ?? 0,
    },
    reviewCount,
    avgRating: reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : 0,
    sentiment,
    trend: months.map(({ month, visitors, headcount }) => ({ month, visitors, headcount })),
    peakHours: hours.map((visits, h) => ({ hour: h, label: h === 0 ? "12AM" : h < 12 ? `${h}AM` : h === 12 ? "12PM" : `${h - 12}PM`, visits, headcount: 0 })),
    peakDays: days.map((visits, dow) => ({ day: DAY[dow], visits, headcount: 0, isWeekend: dow === 0 || dow === 6 })),
    recentLogs: recentLogs.map((l) => ({ ...l, establishment: l.spot?.name ?? l.accommodation?.name ?? "—" })),
    reviews,
    demographics,
  }
}
