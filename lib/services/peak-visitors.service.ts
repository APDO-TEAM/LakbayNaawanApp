import { prisma } from "@/lib/db/prisma"

// Peak Visitor Analytics (#167): when tourist spots get the most visitors, computed from the
// visitor check-in records themselves (their actual check-in date, Manila time). Nothing is hardcoded.

const MANILA_MS = 8 * 60 * 60 * 1000 // UTC+8, no daylight saving
const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export type PeakRangeKey = "week" | "month" | "year" | "custom"
export interface PeakRange { key: PeakRangeKey; from: Date; to: Date; label: string; fromDay: string; toDay: string; /** a custom range whose end is before its start (#335) */ invalid?: boolean }

/** "2026-11-14" for an instant, in Manila. */
export const manilaDay = (d: Date) => new Date(d.getTime() + MANILA_MS).toISOString().slice(0, 10)
/** Midnight in Manila of a "YYYY-MM-DD" day, as an instant. */
const manilaMidnight = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - MANILA_MS)
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const prettyDay = (day: string) => { const [y, m, d] = day.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}` }
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))

/** The period for a filter: This Week (Mon–Sun), This Month, This Year, or a custom range (inclusive days). */
export function peakRange(params: { range?: string; from?: string; to?: string }, now = new Date()): PeakRange {
  const today = manilaDay(now)
  const [y, m] = today.split("-").map(Number)
  let key: PeakRangeKey = params.range === "week" || params.range === "month" || params.range === "custom" ? params.range : "year"
  let fromDay: string, toDay: string
  let invalid = false
  // #365: a custom range must not end before it starts nor reach past today
  if (key === "custom" && isDay(params.from) && isDay(params.to) && params.from <= params.to && params.to <= today) {
    fromDay = params.from
    toDay = params.to
  } else {
    // An incomplete custom range falls back to This Year; an end before the start is flagged (#335)
    if (key === "custom") { invalid = isDay(params.from) && isDay(params.to) && (params.from > params.to || params.to > today || params.from > today); key = "year" }
    if (key === "week") {
      const dow = new Date(Date.parse(`${today}T00:00:00Z`)).getUTCDay() // 0 = Sunday
      fromDay = addDays(today, -((dow + 6) % 7))
      toDay = addDays(fromDay, 6)
    } else if (key === "month") {
      fromDay = `${y}-${String(m).padStart(2, "0")}-01`
      toDay = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`, -1)
    } else {
      fromDay = `${y}-01-01`
      toDay = `${y}-12-31`
    }
  }
  const label = key === "week" ? "This Week" : key === "month" ? "This Month" : key === "year" ? "This Year" : `${prettyDay(fromDay)} – ${prettyDay(toDay)}`
  return { key, from: manilaMidnight(fromDay), to: manilaMidnight(addDays(toDay, 1)), label, fromDay, toDay, invalid }
}

export interface PeakSummary {
  totalVisitors: number
  busiestWeekday: { label: string; visitors: number } | null
  busiestDate: { label: string; visitors: number } | null
  busiestMonth: { label: string; visitors: number } | null
  daily: { day: string; label: string; visitors: number }[]
  monthly: { month: string; label: string; visitors: number }[]
}

/** Groups check-ins by Manila weekday, date and month. Visitors = headcount (group size). */
export function summarizePeaks(logs: { visitedAt: Date; groupSize: number }[], range: Pick<PeakRange, "fromDay" | "toDay">): PeakSummary {
  const byDay = new Map<string, number>()
  const byWeekday = new Array<number>(7).fill(0)
  const byMonth = new Map<string, number>()
  let total = 0
  for (const l of logs) {
    const day = manilaDay(l.visitedAt)
    if (day < range.fromDay || day > range.toDay) continue
    const n = Math.max(l.groupSize, 1)
    total += n
    byDay.set(day, (byDay.get(day) ?? 0) + n)
    byWeekday[new Date(Date.parse(`${day}T00:00:00Z`)).getUTCDay()] += n
    byMonth.set(day.slice(0, 7), (byMonth.get(day.slice(0, 7)) ?? 0) + n)
  }
  const daily: PeakSummary["daily"] = []
  for (let d = range.fromDay; d <= range.toDay; d = addDays(d, 1)) {
    const [, m, dd] = d.split("-").map(Number)
    daily.push({ day: d, label: `${MONTHS[m - 1].slice(0, 3)} ${dd}`, visitors: byDay.get(d) ?? 0 })
  }
  const monthly: PeakSummary["monthly"] = []
  for (let [y, m] = range.fromDay.split("-").map(Number); `${y}-${String(m).padStart(2, "0")}` <= range.toDay.slice(0, 7); m === 12 ? (y++, (m = 1)) : m++) {
    const key = `${y}-${String(m).padStart(2, "0")}`
    monthly.push({ month: key, label: `${MONTHS[m - 1].slice(0, 3)} ${y}`, visitors: byMonth.get(key) ?? 0 })
  }
  const top = <T extends { visitors: number }>(items: T[]) => items.reduce<T | null>((best, i) => (i.visitors > (best?.visitors ?? 0) ? i : best), null)
  const topDay = top(daily)
  const topMonth = top(monthly)
  const topWeekday = top(byWeekday.map((visitors, i) => ({ label: WEEKDAYS[i], visitors })))
  return {
    totalVisitors: total,
    busiestWeekday: topWeekday,
    busiestDate: topDay && { label: prettyDay(topDay.day), visitors: topDay.visitors },
    busiestMonth: topMonth && { label: (() => { const [y, m] = topMonth.month.split("-").map(Number); return `${MONTHS[m - 1]} ${y}` })(), visitors: topMonth.visitors },
    daily,
    monthly,
  }
}

/** spotIds: the tourist spots to include; undefined = all tourist spots (admin). An empty list = nothing. */
export async function getPeakVisitorAnalytics(range: PeakRange, spotIds?: string[]) {
  if (spotIds && spotIds.length === 0) return summarizePeaks([], range)
  const logs = await prisma.visitorLog.findMany({
    where: { visitedAt: { gte: range.from, lt: range.to }, spotId: spotIds ? { in: spotIds } : { not: null } },
    select: { visitedAt: true, groupSize: true },
  })
  return summarizePeaks(logs, range)
}
