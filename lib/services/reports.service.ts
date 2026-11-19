import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import { peakRange, manilaDay } from "@/lib/services/peak-visitors.service"

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function getMonthBounds(year: number, month: number) {
  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 0, 23, 59, 59, 999)
  return { start, end }
}

export function getQuarterBounds(year: number, quarter: 1 | 2 | 3 | 4) {
  const startMonth = (quarter - 1) * 3
  const start = new Date(year, startMonth, 1)
  const end = new Date(year, startMonth + 3, 0, 23, 59, 59, 999)
  return { start, end }
}

// ─── Admin dashboard metrics ──────────────────────────────────────────────────

export async function getAdminDashboardMetrics() {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

  const [
    totalVisitorLogs,
    monthlyVisitorLogs,
    activeSpots,
    totalFeedback,
    avgRatingResult,
    negativeFeedback,
    totalItineraries,
    mostVisitedSpot,
  ] = await Promise.all([
    prisma.visitorLog.count(),
    prisma.visitorLog.count({ where: { visitedAt: { gte: monthStart, lte: monthEnd } } }),
    prisma.touristSpot.count({ where: { status: "PUBLISHED" } }),
    prisma.feedback.count(),
    prisma.feedback.aggregate({ _avg: { rating: true } }),
    prisma.feedback.count({ where: { sentiment: "NEGATIVE" } }),
    prisma.itinerary.count(),
    prisma.touristSpot.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { visitCount: "desc" },
      select: { name: true, visitCount: true },
    }),
  ])

  // Total headcount (sum of groupSize)
  const headcountResult = await prisma.visitorLog.aggregate({ _sum: { groupSize: true } })
  const totalHeadcount = headcountResult._sum.groupSize ?? 0

  const monthlyHeadcount = await prisma.visitorLog.aggregate({
    where: { visitedAt: { gte: monthStart, lte: monthEnd } },
    _sum: { groupSize: true },
  })

  return {
    totalVisitorLogs,
    totalHeadcount,
    monthlyVisitorLogs,
    monthlyHeadcount: monthlyHeadcount._sum.groupSize ?? 0,
    activeSpots,
    totalFeedback,
    avgRating: Math.round((avgRatingResult._avg.rating ?? 0) * 10) / 10,
    negativeFeedback,
    totalItineraries,
    mostVisitedSpot,
  }
}

// ─── Visitor trend (last N months) ───────────────────────────────────────────

export async function getVisitorTrend(months = 6) {
  const results: { month: string; visitors: number; headcount: number }[] = []
  const now = new Date()

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const { start, end } = getMonthBounds(d.getFullYear(), d.getMonth() + 1)

    const [logs, hc] = await Promise.all([
      prisma.visitorLog.count({ where: { visitedAt: { gte: start, lte: end } } }),
      prisma.visitorLog.aggregate({ where: { visitedAt: { gte: start, lte: end } }, _sum: { groupSize: true } }),
    ])

    results.push({
      month: d.toLocaleDateString("en-PH", { month: "short", year: "numeric" }),
      visitors: logs,
      headcount: hc._sum.groupSize ?? 0,
    })
  }

  return results
}

/** Per-month counts for the dashboard sparklines and trend chips (oldest first). */
export async function getMonthlyActivity(months = 6) {
  const now = new Date()
  const rows = await Promise.all(
    Array.from({ length: months }, async (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - k), 1)
      const { start, end } = getMonthBounds(d.getFullYear(), d.getMonth() + 1)
      const range = { gte: start, lte: end }
      const [feedback, negative, itineraries] = await Promise.all([
        prisma.feedback.count({ where: { createdAt: range } }),
        prisma.feedback.count({ where: { createdAt: range, sentiment: "NEGATIVE" } }),
        prisma.itinerary.count({ where: { createdAt: range } }),
      ])
      return { feedback, negative, itineraries }
    })
  )
  return {
    feedback: rows.map((r) => r.feedback),
    negative: rows.map((r) => r.negative),
    itineraries: rows.map((r) => r.itineraries),
  }
}

// ─── Destination performance ──────────────────────────────────────────────────

export async function getDestinationPerformance(limit = 10) {
  const spots = await prisma.touristSpot.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true, name: true, visitCount: true, rating: true, reviewCount: true,
      category: { select: { name: true, color: true } },
      _count: { select: { visitorLogs: true, feedbacks: true, itineraryStops: true } },
    },
    orderBy: { visitCount: "desc" },
    take: limit,
  })

  return spots.map((s, idx) => ({
    rank: idx + 1,
    id: s.id,
    name: s.name,
    visitCount: s.visitCount,
    rating: s.rating,
    reviewCount: s.reviewCount,
    categoryName: s.category?.name ?? "—",
    categoryColor: s.category?.color ?? "#10b981",
    logCount: s._count.visitorLogs,
    feedbackCount: s._count.feedbacks,
    itineraryCount: s._count.itineraryStops,
  }))
}

// ─── Feedback summary ─────────────────────────────────────────────────────────

export async function getFeedbackSummary(dateFrom?: Date, dateTo?: Date, spotId?: string) {
  const where = {
    ...(dateFrom && dateTo ? { createdAt: { gte: dateFrom, lte: dateTo } } : undefined),
    ...(spotId ? { spotId } : undefined),
  }

  const [total, bysentiment, avg, bySpot] = await Promise.all([
    prisma.feedback.count({ where }),
    prisma.feedback.groupBy({
      by: ["sentiment"],
      where,
      _count: { id: true },
    }),
    prisma.feedback.aggregate({ where, _avg: { rating: true } }),
    prisma.feedback.groupBy({
      by: ["spotId"],
      where,
      _count: { id: true },
      _avg: { rating: true },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
  ])

  const sentimentMap: Record<string, number> = { POSITIVE: 0, NEUTRAL: 0, NEGATIVE: 0 }
  for (const s of bysentiment) {
    sentimentMap[s.sentiment] = s._count.id
  }

  return {
    total,
    avgRating: Math.round((avg._avg.rating ?? 0) * 10) / 10,
    positive: sentimentMap.POSITIVE,
    neutral: sentimentMap.NEUTRAL,
    negative: sentimentMap.NEGATIVE,
    bySpot,
  }
}

// ─── Demographic summary ──────────────────────────────────────────────────────

/** `filter` is a spot id, or a Visitor Records where-clause (establishment / visit type / source…). */
export async function getDemographicSummary(dateFrom?: Date, dateTo?: Date, filter?: string | Prisma.VisitorLogWhereInput) {
  const where: Prisma.VisitorLogWhereInput = {
    ...(dateFrom && dateTo ? { visitedAt: { gte: dateFrom, lte: dateTo } } : undefined),
    ...(typeof filter === "string" ? { spotId: filter } : filter),
  }

  const [bySource, genderResult, residenceData] = await Promise.all([
    prisma.visitorLog.groupBy({
      by: ["source"],
      where,
      _count: { id: true },
      _sum: { groupSize: true },
    }),
    prisma.visitorLog.aggregate({
      where,
      _sum: { maleCount: true, femaleCount: true, groupSize: true },
    }),
    prisma.visitorLog.groupBy({
      by: ["residence"],
      where,
      _count: { id: true },
      _sum: { groupSize: true },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
  ])

  const totalHeadcount = genderResult._sum.groupSize ?? 0
  const maleCount = genderResult._sum.maleCount ?? 0
  const femaleCount = genderResult._sum.femaleCount ?? 0

  // Classify: foreign if country != PH / not Philippines; domestic if province set; local otherwise
  const foreign = await prisma.visitorLog.aggregate({
    where: {
      ...where,
      AND: [
        { country: { not: null } },
        { country: { not: "Philippines" } },
        { country: { not: "PH" } },
      ],
    },
    _sum: { groupSize: true },
  })

  const domestic = await prisma.visitorLog.aggregate({
    where: {
      ...where,
      province: { not: null },
      OR: [{ country: null }, { country: "Philippines" }, { country: "PH" }],
    },
    _sum: { groupSize: true },
  })

  return {
    totalHeadcount,
    maleCount,
    femaleCount,
    localHeadcount: Math.max(0, totalHeadcount - (foreign._sum.groupSize ?? 0) - (domestic._sum.groupSize ?? 0)),
    domesticHeadcount: domestic._sum.groupSize ?? 0,
    foreignHeadcount: foreign._sum.groupSize ?? 0,
    bySource: bySource.map((s) => ({ source: s.source, count: s._count.id, headcount: s._sum.groupSize ?? 0 })),
    topResidences: residenceData.map((r) => ({
      residence: r.residence ?? "Unknown",
      groups: r._count.id,
      headcount: r._sum.groupSize ?? 0,
    })),
  }
}

// ─── Itinerary insights ───────────────────────────────────────────────────────

export async function getItinerarySummary() {
  const [total, byTheme, byBudgetStatus, avgData] = await Promise.all([
    prisma.itinerary.count(),
    prisma.itinerary.groupBy({
      by: ["theme"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    }),
    prisma.itinerary.groupBy({
      by: ["budgetStatus"],
      _count: { id: true },
    }),
    prisma.itinerary.aggregate({
      _avg: { budget: true, totalEstimatedCost: true, groupSize: true },
    }),
  ])

  const overBudget = byBudgetStatus.find((s) => s.budgetStatus === "OVER_BUDGET")?._count.id ?? 0

  return {
    total,
    byTheme: byTheme.map((t) => ({ theme: t.theme, count: t._count.id })),
    byBudgetStatus: byBudgetStatus.map((s) => ({ status: s.budgetStatus, count: s._count.id })),
    overBudget,
    avgBudget: Math.round((avgData._avg.budget ?? 0)),
    avgEstimatedCost: Math.round((avgData._avg.totalEstimatedCost ?? 0)),
    avgGroupSize: Math.round((avgData._avg.groupSize ?? 0) * 10) / 10,
  }
}

// ─── Full tourism report ──────────────────────────────────────────────────────

export interface ReportFilters {
  type: "MONTHLY" | "QUARTERLY" | "CUSTOM"
  year?: number
  month?: number
  quarter?: 1 | 2 | 3 | 4
  dateFrom?: string
  dateTo?: string
  spotId?: string
}

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export async function generateTourismReport(filters: ReportFilters) {
  let dateFrom: Date
  let dateTo: Date
  let periodLabel: string

  const year = filters.year ?? new Date().getFullYear()

  if (filters.type === "MONTHLY" && filters.month) {
    const bounds = getMonthBounds(year, filters.month)
    dateFrom = bounds.start
    dateTo = bounds.end
    periodLabel = new Date(year, filters.month - 1, 1).toLocaleDateString("en-PH", { month: "long", year: "numeric" })
  } else if (filters.type === "QUARTERLY" && filters.quarter) {
    const bounds = getQuarterBounds(year, filters.quarter)
    dateFrom = bounds.start
    dateTo = bounds.end
    const qLabels = { 1: "Q1 (Jan–Mar)", 2: "Q2 (Apr–Jun)", 3: "Q3 (Jul–Sep)", 4: "Q4 (Oct–Dec)" }
    periodLabel = `${qLabels[filters.quarter]} ${year}`
  } else if (filters.type === "CUSTOM" && filters.dateFrom && filters.dateTo) {
    dateFrom = new Date(filters.dateFrom)
    dateTo = new Date(filters.dateTo + "T23:59:59")
    periodLabel = `${filters.dateFrom} to ${filters.dateTo}`
  } else {
    const now = new Date()
    const bounds = getMonthBounds(now.getFullYear(), now.getMonth() + 1)
    dateFrom = bounds.start
    dateTo = bounds.end
    periodLabel = "Current Month"
  }

  const spotFilter = filters.spotId ? { spotId: filters.spotId } : undefined

  const [visitors, demographics, feedbackSummary, itinerarySummary, topDestinations] =
    await Promise.all([
      prisma.visitorLog.aggregate({
        where: { ...spotFilter, visitedAt: { gte: dateFrom, lte: dateTo } },
        _count: { id: true },
        _sum: { groupSize: true, maleCount: true, femaleCount: true },
        _avg: { groupSize: true },
      }),
      getDemographicSummary(dateFrom, dateTo, filters.spotId),
      getFeedbackSummary(dateFrom, dateTo, filters.spotId),
      getItinerarySummary(),
      getDestinationPerformance(5),
    ])

  return {
    title: "Naawan Tourism Statistical Report",
    period: periodLabel,
    generatedAt: new Date().toISOString(),
    dateFrom: dateFrom.toISOString(),
    dateTo: dateTo.toISOString(),
    // Calendar dates (YYYY-MM-DD) for export links — toISOString() shifts a
    // local midnight into the previous day when the server isn't on UTC.
    periodStart: toYmd(dateFrom),
    periodEnd: toYmd(dateTo),
    visitors: {
      groups: visitors._count.id,
      headcount: visitors._sum.groupSize ?? 0,
      avgGroupSize: Math.round((visitors._avg.groupSize ?? 0) * 10) / 10,
      maleCount: visitors._sum.maleCount ?? 0,
      femaleCount: visitors._sum.femaleCount ?? 0,
    },
    demographics,
    feedback: feedbackSummary,
    itineraries: itinerarySummary,
    topDestinations,
  }
}

// ─── Peak analytics ───────────────────────────────────────────────────────

export async function getPeakHourData(spotId?: string) {
  type HourRow = { hour: number; visits: bigint; headcount: bigint }

  const rows: HourRow[] = spotId
    ? await prisma.$queryRaw`
        SELECT
          EXTRACT(HOUR FROM "visitedAt" AT TIME ZONE 'Asia/Manila')::int AS hour,
          COUNT(*) AS visits,
          COALESCE(SUM("groupSize"), 0) AS headcount
        FROM "VisitorLog"
        WHERE "spotId" = ${spotId}
        GROUP BY hour
        ORDER BY hour
      `
    : await prisma.$queryRaw`
        SELECT
          EXTRACT(HOUR FROM "visitedAt" AT TIME ZONE 'Asia/Manila')::int AS hour,
          COUNT(*) AS visits,
          COALESCE(SUM("groupSize"), 0) AS headcount
        FROM "VisitorLog"
        GROUP BY hour
        ORDER BY hour
      `

  const map = new Map(rows.map((r) => [r.hour, r]))
  return Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    label: h === 0 ? "12AM" : h < 12 ? `${h}AM` : h === 12 ? "12PM" : `${h - 12}PM`,
    visits: Number(map.get(h)?.visits ?? 0),
    headcount: Number(map.get(h)?.headcount ?? 0),
  }))
}

export async function getPeakDayData(spotId?: string) {
  type DayRow = { dow: number; visits: bigint; headcount: bigint }

  const rows: DayRow[] = spotId
    ? await prisma.$queryRaw`
        SELECT
          EXTRACT(DOW FROM "visitedAt" AT TIME ZONE 'Asia/Manila')::int AS dow,
          COUNT(*) AS visits,
          COALESCE(SUM("groupSize"), 0) AS headcount
        FROM "VisitorLog"
        WHERE "spotId" = ${spotId}
        GROUP BY dow
        ORDER BY dow
      `
    : await prisma.$queryRaw`
        SELECT
          EXTRACT(DOW FROM "visitedAt" AT TIME ZONE 'Asia/Manila')::int AS dow,
          COUNT(*) AS visits,
          COALESCE(SUM("groupSize"), 0) AS headcount
        FROM "VisitorLog"
        GROUP BY dow
        ORDER BY dow
      `

  const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const map = new Map(rows.map((r) => [r.dow, r]))
  return DAY_LABELS.map((label, dow) => ({
    day: label,
    visits: Number(map.get(dow)?.visits ?? 0),
    headcount: Number(map.get(dow)?.headcount ?? 0),
    isWeekend: dow === 0 || dow === 6,
  }))
}

// ─── Manager spot analytics ───────────────────────────────────────────────────

export async function getManagerSpotAnalytics(spotId: string) {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

  const [monthlyLogs, totalLogs, bySource, feedbackStats, trend] = await Promise.all([
    prisma.visitorLog.count({ where: { spotId, visitedAt: { gte: monthStart, lte: monthEnd } } }),
    prisma.visitorLog.count({ where: { spotId } }),
    prisma.visitorLog.groupBy({
      by: ["source"],
      where: { spotId },
      _count: { id: true },
      _sum: { groupSize: true },
    }),
    prisma.feedback.aggregate({
      where: { spotId },
      _count: { id: true },
      _avg: { rating: true },
    }),
    (async () => {
      const months = []
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const { start, end } = getMonthBounds(d.getFullYear(), d.getMonth() + 1)
        const count = await prisma.visitorLog.count({ where: { spotId, visitedAt: { gte: start, lte: end } } })
        months.push({ month: d.toLocaleDateString("en-PH", { month: "short" }), visitors: count })
      }
      return months
    })(),
  ])

  const negativeFeedback = await prisma.feedback.count({ where: { spotId, sentiment: "NEGATIVE" } })
  const monthlyHeadcount = await prisma.visitorLog.aggregate({
    where: { spotId, visitedAt: { gte: monthStart, lte: monthEnd } },
    _sum: { groupSize: true },
  })

  return {
    monthlyLogs,
    monthlyHeadcount: monthlyHeadcount._sum.groupSize ?? 0,
    totalLogs,
    bySource: bySource.map((s) => ({ source: s.source, count: s._count.id, headcount: s._sum.groupSize ?? 0 })),
    totalFeedback: feedbackStats._count.id,
    avgRating: Math.round((feedbackStats._avg.rating ?? 0) * 10) / 10,
    negativeFeedback,
    trend,
  }
}

/**
 * Visitor Trends for the Admin Dashboard (#245): check-ins and headcount per day (This Week,
 * This Month) or per month (This Year), in Manila time, from the visitor records.
 */
export async function getVisitorTrendFor(rangeKey: "week" | "month" | "year", now = new Date()) {
  const range = peakRange({ range: rangeKey }, now)
  const logs = await prisma.visitorLog.findMany({
    where: { visitedAt: { gte: range.from, lt: range.to } },
    select: { visitedAt: true, groupSize: true },
  })
  const buckets = new Map<string, { visitors: number; headcount: number }>()
  const keys: { key: string; label: string }[] = []
  // Up to today: days and months still ahead aren't shown as zero visitors
  const today = manilaDay(now)
  if (rangeKey === "year") {
    const y = range.fromDay.slice(0, 4)
    for (let m = 1; m <= Number(today.slice(5, 7)); m++) {
      const key = `${y}-${String(m).padStart(2, "0")}`
      keys.push({ key, label: new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-PH", { month: "short", timeZone: "UTC" }) })
    }
  } else {
    for (let d = range.fromDay; d <= range.toDay && d <= today; d = new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) {
      keys.push({ key: d, label: new Date(`${d}T00:00:00Z`).toLocaleDateString("en-PH", rangeKey === "week" ? { weekday: "short", day: "numeric", timeZone: "UTC" } : { day: "numeric", timeZone: "UTC" }) })
    }
  }
  for (const k of keys) buckets.set(k.key, { visitors: 0, headcount: 0 })
  for (const l of logs) {
    const day = manilaDay(l.visitedAt)
    const b = buckets.get(rangeKey === "year" ? day.slice(0, 7) : day)
    if (b) { b.visitors++; b.headcount += l.groupSize }
  }
  return { label: range.label, data: keys.map((k) => ({ month: k.label, ...buckets.get(k.key)! })) }
}
