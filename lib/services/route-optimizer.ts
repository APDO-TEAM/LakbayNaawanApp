// Destination order for "Choose My Tourist Spots" (#162). The tourist picks the places; this picks
// the order. Pure and deterministic so it can be tested without a database.
//
//  1. Days: spots are grouped by direction from the starting point (a sweep around it), trying every
//     rotation of the cut so each day stays in one area and nobody criss-crosses town.
//  2. Each day: every visiting order is compared when there are few stops (exact), otherwise the
//     nearest-feasible start is improved with 2-opt swaps.
//  3. Score: Save Money compares registered fares first, then travel time; Save Time the reverse.
//     A missing fare is never counted as ₱0 — it counts as unknown and the plan says so.
//  4. Schedule: arrivals wait for opening time; a stop that can't be reached before closing, or a day
//     that runs past the end of the day, is penalised and reported instead of silently dropped.

export type Priority = "SAVE_MONEY" | "SAVE_TIME"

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
  priority: Priority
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

function cost(d: DayScore, priority: Priority) {
  const money = d.fare + d.unknown * MISSING_FARE_PENALTY
  const primary = priority === "SAVE_MONEY" ? money : d.minutes
  const secondary = priority === "SAVE_MONEY" ? d.minutes : money
  return d.late * LATE_PENALTY + primary * 1000 + secondary
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs]
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
}

/** Best visiting order for one day's stops. */
export function orderDay(stops: OptStop[], input: OptimizeInput): { order: OptStop[]; score: DayScore } {
  if (stops.length === 0) return { order: [], score: { fare: 0, unknown: 0, minutes: 0, late: 0, warnings: [] } }
  let best: OptStop[] = stops
  let bestCost = Infinity
  if (stops.length <= 7) {
    // 7! = 5040 orders — small enough to compare all of them
    for (const p of permutations(stops)) {
      const c = cost(scoreDay(p, input), input.priority)
      if (c < bestCost) { bestCost = c; best = p }
    }
  } else {
    // Greedy start (cheapest/fastest next ride), then 2-opt until no swap helps
    const left = [...stops]
    const route: OptStop[] = []
    let pos: { id: string | null; lat: number; lng: number } = input.start
    while (left.length) {
      left.sort((a, b) => {
        const la = input.leg(pos, a), lb = input.leg(pos, b)
        return input.priority === "SAVE_MONEY" ? (la.fare ?? MISSING_FARE_PENALTY) - (lb.fare ?? MISSING_FARE_PENALTY) || la.minutes - lb.minutes : la.minutes - lb.minutes
      })
      pos = left.shift()!
      route.push(pos as OptStop)
    }
    best = route
    bestCost = cost(scoreDay(best, input), input.priority)
    for (let improved = true; improved;) {
      improved = false
      for (let i = 0; i < best.length - 1; i++) {
        for (let j = i + 1; j < best.length; j++) {
          const cand = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)]
          const c = cost(scoreDay(cand, input), input.priority)
          if (c < bestCost) { bestCost = c; best = cand; improved = true }
        }
      }
    }
  }
  return { order: best, score: scoreDay(best, input) }
}

/** Splits the tourist's spots into days and orders each day. Every selected spot is kept. */
export function optimizeRoute(input: OptimizeInput): OptimizeResult {
  const days = Math.max(1, Math.min(input.days, input.stops.length || 1))
  if (input.stops.length === 0) return { days: Array.from({ length: input.days }, () => []), unknownFares: 0, warnings: [] }

  // Sweep: stops sorted by direction from the start, ties by distance
  const angle = (s: OptStop) => Math.atan2(s.lat - input.start.lat, s.lng - input.start.lng)
  const dist = (s: OptStop) => (s.lat - input.start.lat) ** 2 + (s.lng - input.start.lng) ** 2
  const swept = [...input.stops].sort((a, b) => angle(a) - angle(b) || dist(a) - dist(b) || a.id.localeCompare(b.id))

  // Even split sizes (the first days take the extra stops)
  const base = Math.floor(swept.length / days), extra = swept.length % days
  const sizes = Array.from({ length: days }, (_, i) => base + (i < extra ? 1 : 0))

  let best: { days: OptStop[][]; scores: DayScore[]; cost: number } | null = null
  for (let rot = 0; rot < (days > 1 ? swept.length : 1); rot++) {
    const ring = [...swept.slice(rot), ...swept.slice(0, rot)]
    const groups: OptStop[][] = []
    let k = 0
    for (const n of sizes) { groups.push(ring.slice(k, k + n)); k += n }
    const ordered = groups.map((g) => orderDay(g, input))
    const total = ordered.reduce((s, d) => s + cost(d.score, input.priority), 0)
    if (!best || total < best.cost) best = { days: ordered.map((d) => d.order), scores: ordered.map((d) => d.score), cost: total }
  }
  // Days with their nearest stops first make for an easier first day
  const result = best!.days.map((d, i) => ({ d, s: best!.scores[i] }))
  return {
    days: [...result.map((r) => r.d.map((s) => s.id)), ...Array.from({ length: input.days - result.length }, () => [] as string[])],
    unknownFares: result.reduce((n, r) => n + r.s.unknown, 0),
    warnings: result.flatMap((r, i) => r.s.warnings.map((w) => (input.days > 1 ? `Day ${i + 1}: ${w}` : w))),
  }
}
