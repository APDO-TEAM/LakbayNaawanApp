// Destination order for the itinerary planners (#162, #265). The tourist picks the Route Order
// Preference; this arranges the stops by their distance from the Naawan Bus Terminal:
//
//  • Nearby First: nearest to farthest.  • Farthest First: farthest to nearest.
//
// Over several days the stops are split in that same order (Day 1 gets the first ones), so each day
// keeps the chosen direction. Travel time, fares and opening hours are still checked for every ride:
// a missing fare is never counted as ₱0, and a stop reached after closing or a day that runs late is
// reported instead of silently dropped. Pure and deterministic so it can be tested without a database.

export type RouteOrder = "NEARBY_FIRST" | "FARTHEST_FIRST"
/** @deprecated the old Save Money / Save Time choice (#162); saved plans that still carry it read as Nearby First */
export type Priority = RouteOrder

export interface OptStop {
  id: string
  name: string
  lat: number
  lng: number
  /** "HH:MM", 24h; null = open all day */
  openingTime: string | null
  closingTime: string | null
  visitMinutes: number
}

export interface Leg {
  /** Registered fare for this ride, or null when none is registered */
  fare: number | null
  minutes: number
}

export interface OptimizeInput {
  start: { id: string | null; lat: number; lng: number }
  stops: OptStop[]
  days: number
  priority: RouteOrder
  /** Where distances are measured from for the order (the Naawan Bus Terminal); defaults to start */
  orderFrom?: { lat: number; lng: number }
  /** Minutes after midnight; defaults 8:00 → 18:00 */
  dayStart?: number
  dayEnd?: number
  leg: (from: { id: string | null; lat: number; lng: number }, to: OptStop) => Leg
}

export interface OptimizeResult {
  days: string[][]
  /** Rides in the chosen route with no registered fare */
  unknownFares: number
  /** Stops reached after closing time, or days that run late */
  warnings: string[]
}

const MISSING_FARE_PENALTY = 1000 // ranks a route with an unknown fare after any fully-priced one
const LATE_PENALTY = 100_000 // infeasible beats nothing, but always loses to a feasible order

// Opening hours are "HH:MM" (24-hour) or, in older records, "H:MM AM/PM" — both are read (#251)
export const toMinutes = (time: string | null, fallback: number) => {
  if (!time) return fallback
  const m = time.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!m) return fallback
  let h = Number(m[1])
  const suffix = m[3]?.toUpperCase()
  if (suffix === "PM" && h !== 12) h += 12
  if (suffix === "AM" && h === 12) h = 0
  return h * 60 + Number(m[2])
}
const fmt = (min: number) => {
  const h = Math.floor(min / 60) % 24, m = min % 60
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`
}

interface DayScore { fare: number; unknown: number; minutes: number; late: number; warnings: string[] }

function scoreDay(order: OptStop[], input: OptimizeInput): DayScore {
  const dayStart = input.dayStart ?? 8 * 60
  const dayEnd = input.dayEnd ?? 18 * 60
  let at = dayStart
  let pos: { id: string | null; lat: number; lng: number } = input.start
  let fare = 0, unknown = 0, minutes = 0, late = 0
  const warnings: string[] = []
  for (const s of order) {
    const l = input.leg(pos, s)
    minutes += l.minutes
    if (l.fare == null) unknown++
    else fare += l.fare
    at += l.minutes
    const opens = toMinutes(s.openingTime, 0)
    const closes = toMinutes(s.closingTime, 24 * 60)
    if (at < opens) { minutes += opens - at; at = opens } // waiting counts as time spent
    if (at + Math.min(s.visitMinutes, 60) > closes) {
      late++
      warnings.push(`${s.name} closes at ${fmt(closes)} — this order arrives around ${fmt(at)}.`)
    }
    at += s.visitMinutes
    pos = s
  }
  if (at > dayEnd && order.length) {
    late++
    warnings.push(`This day runs until about ${fmt(at)}. Consider another day or fewer stops.`)
  }
  return { fare, unknown, minutes, late, warnings }
}

const toRad = (d: number) => (d * Math.PI) / 180
/** Straight-line km between two points (the order only needs to compare distances). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

/** The stops in the Route Order Preference: by distance from the terminal, nearest or farthest first. */
export function orderStops(stops: OptStop[], order: RouteOrder, from: { lat: number; lng: number }): OptStop[] {
  const dir = order === "FARTHEST_FIRST" ? -1 : 1
  return [...stops].sort((a, b) => dir * (distanceKm(from, a) - distanceKm(from, b)) || a.id.localeCompare(b.id))
}

/** Splits the tourist's spots into days in the chosen order. Every selected spot is kept. */
export function optimizeRoute(input: OptimizeInput): OptimizeResult {
  const days = Math.max(1, Math.min(input.days, input.stops.length || 1))
  if (input.stops.length === 0) return { days: Array.from({ length: input.days }, () => []), unknownFares: 0, warnings: [] }
  const ordered = orderStops(input.stops, input.priority, input.orderFrom ?? input.start)

  // Even split sizes (the first days take the extra stops)
  const base = Math.floor(ordered.length / days), extra = ordered.length % days
  const groups: OptStop[][] = []
  let k = 0
  for (let i = 0; i < days; i++) { const n = base + (i < extra ? 1 : 0); groups.push(ordered.slice(k, k + n)); k += n }
  const scores = groups.map((g) => scoreDay(g, input))
  return {
    days: [...groups.map((g) => g.map((s) => s.id)), ...Array.from({ length: input.days - groups.length }, () => [] as string[])],
    unknownFares: scores.reduce((n, s) => n + s.unknown, 0),
    warnings: scores.flatMap((s, i) => s.warnings.map((w) => (input.days > 1 ? `Day ${i + 1}: ${w}` : w))),
  }
}
