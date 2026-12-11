// Pure (database-free) helpers that turn an ordered set of stops plus the
// chosen meals/accommodation into a per-day timeline, cascade the times
// through it, and derive every cost total from it. Shared by
// generateItinerary() and recalculateItinerary() so a fresh generation and an
// edited draft are always timed and priced by exactly the same rules — and
// kept free of Prisma imports so it can be unit-tested and used client-side.

import type { BudgetStatus } from "@prisma/client"
import type {
  AccommodationRecommendation,
  DiningRecommendation,
  GeneratedDay,
  GeneratedItinerary,
  GeneratedStop,
  MealType,
  TimelineEntry,
} from "./itinerary.service"
import { BREAKFAST_LATEST_MINUTES } from "@/lib/utils/manila-time"

// ─── Timing constants ────────────────────────────────────────────────────────

/** When each day's timeline begins (checkout/breakfast happen from here). */
export const DAY_START_TIME = "07:00"
/** Destinations are never scheduled before this, even if nothing precedes them. */
export const FIRST_STOP_EARLIEST_TIME = "08:00"
/** Travel/transition time after leaving a destination, before whatever is next. */
export const TRAVEL_BUFFER_MINUTES = 30
/** Extra visit time added to a stop for each activity the tourist selects there. */
export const ACTIVITY_DURATION_MINUTES = 45
/** Time reserved for a meal, including getting to the next entry. */
export const MEAL_DURATION_MINUTES = 60
/** Time reserved for checking out of the previous night's accommodation. */
export const ACCOMMODATION_CHECKOUT_MINUTES = 30
export const LUNCH_EARLIEST_TIME = "11:00"
export const DINNER_EARLIEST_TIME = "18:00"
export const ACCOMMODATION_CHECKIN_EARLIEST_TIME = "14:00"

export const MEAL_TYPES: readonly MealType[] = ["Breakfast", "Lunch", "Dinner"] as const

// ─── Time helpers ────────────────────────────────────────────────────────────

/** Rough ride time for a leg, used wherever a leg's "~N min" is shown. */
export function estimateTravelMinutes(distanceKm: number | null): number {
  if (!distanceKm || distanceKm === 0) return 15
  return Math.max(10, Math.round(distanceKm * 4))
}

export function toMinutes(time24: string): number {
  const [h, m] = time24.split(":").map(Number)
  return h * 60 + m
}

export function addMinutes(time24: string, minutes: number): string {
  const total = toMinutes(time24) + minutes
  const nh = Math.floor(total / 60) % 24
  const nm = total % 60
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`
}

function laterOf(a: string, b: string): string {
  return toMinutes(a) >= toMinutes(b) ? a : b
}

export function formatTime12(time24: string): string {
  const [h, m] = time24.split(":").map(Number)
  const suffix = h >= 12 ? "PM" : "AM"
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`
}

export function baseStopDurationMinutes(pace: string): number {
  return pace === "PACKED" ? 90 : pace === "RELAXED" ? 150 : 120
}

/**
 * Index (0-based) of the stop lunch is served after: the "mid-day" stop.
 * 1 stop -> after stop 1; 2 -> after 1; 3 -> after 2; 4 -> after 2.
 */
export function lunchAfterStopIndex(stopCount: number): number {
  return Math.max(0, Math.ceil(stopCount / 2) - 1)
}

/**
 * Where the day's first destination can start, given what precedes it —
 * used by the route generator so its opening-hours check sees the same
 * arrival times the final timeline will show.
 */
export function firstStopCursor(hasCheckout: boolean, hasBreakfast: boolean, startTime?: string | null): string {
  let cursor = startTime ? laterOf(DAY_START_TIME, startTime) : DAY_START_TIME
  if (hasCheckout) cursor = addMinutes(cursor, ACCOMMODATION_CHECKOUT_MINUTES)
  if (hasBreakfast && breakfastFits(cursor)) cursor = addMinutes(cursor, MEAL_DURATION_MINUTES)
  return laterOf(cursor, FIRST_STOP_EARLIEST_TIME)
}

/** Breakfast is suggested only on a day that starts before 10:00 AM (a trip starting later today, #407) */
export function breakfastFits(cursor: string): boolean {
  return toMinutes(cursor) < BREAKFAST_LATEST_MINUTES
}

/** Cursor after lunch, given the cursor when the previous stop was left. */
export function cursorAfterLunch(cursor: string): string {
  return addMinutes(laterOf(cursor, LUNCH_EARLIEST_TIME), MEAL_DURATION_MINUTES)
}

// ─── Activity selection ──────────────────────────────────────────────────────

/**
 * Applies a set of selected activity ids to a stop: drops ids that aren't
 * among that stop's candidates (e.g. stale ids after the stop was swapped),
 * and recomputes the stop's activity cost (price x group size, matching how
 * entrance fees are expressed as a whole-group cost) and visit duration.
 */
export function applyActivitySelection(
  stop: GeneratedStop,
  selectedIds: readonly string[],
  groupSize: number,
  baseDurationMinutes: number
): GeneratedStop {
  const valid = new Set(stop.availableActivities.map((a) => a.id))
  const selectedActivityIds = [...new Set(selectedIds)].filter((id) => valid.has(id))
  const pricePerPerson = stop.availableActivities
    .filter((a) => selectedActivityIds.includes(a.id))
    .reduce((sum, a) => sum + (a.price ?? 0), 0)
  return {
    ...stop,
    selectedActivityIds,
    activityCost: Math.round(pricePerPerson * groupSize * 100) / 100,
    estimatedDurationMinutes: baseDurationMinutes + selectedActivityIds.length * ACTIVITY_DURATION_MINUTES,
  }
}

// ─── Timeline building ───────────────────────────────────────────────────────

export interface DayPlanInput {
  dayNumber: number
  /** Stops in visiting order; arrival times are (re)computed here. */
  stops: GeneratedStop[]
  meals: Partial<Record<MealType, DiningRecommendation>>
  /** Accommodation being checked out of at the start of this day, if any. */
  checkout: AccommodationRecommendation | null
  /** Accommodation being checked into at the end of this day, if any. */
  checkin: AccommodationRecommendation | null
  /** A trip starting later today (#407): this day starts then instead of 7:00 AM */
  startTime?: string | null
}

/**
 * Lays one day out in order — [checkout] [breakfast] stop… [lunch after the
 * mid-day stop] …stop [dinner] [check-in] — and cascades estimated times
 * through every entry, so a longer stop (e.g. more activities) pushes back
 * everything after it. A stop whose time the tourist set ("Edit Time") keeps
 * that time, and the entries after it cascade from there.
 */
export function buildDayTimeline(plan: DayPlanInput): GeneratedDay {
  const timeline: TimelineEntry[] = []
  const push = (entry: DistributiveOmit<TimelineEntry, "order">) => {
    timeline.push({ ...entry, order: timeline.length + 1 } as TimelineEntry)
  }

  let cursor = plan.startTime ? laterOf(DAY_START_TIME, plan.startTime) : DAY_START_TIME

  if (plan.checkout) {
    push({ type: "ACCOMMODATION_CHECKOUT", estimatedTime: formatTime12(cursor), accommodation: plan.checkout })
    cursor = addMinutes(cursor, ACCOMMODATION_CHECKOUT_MINUTES)
  }

  const pushMeal = (meal: MealType, earliest: string | null) => {
    const dining = plan.meals[meal]
    if (!dining) return
    if (earliest) cursor = laterOf(cursor, earliest)
    push({
      type: "MEAL",
      estimatedTime: formatTime12(cursor),
      meal,
      dining: { ...dining, dayNumber: plan.dayNumber, meal },
    })
    cursor = addMinutes(cursor, MEAL_DURATION_MINUTES)
  }

  if (breakfastFits(cursor)) pushMeal("Breakfast", null)

  const lunchIdx = lunchAfterStopIndex(plan.stops.length)
  plan.stops.forEach((stop, idx) => {
    if (stop.fixedArrivalTime) cursor = stop.fixedArrivalTime
    else if (idx === 0) cursor = laterOf(cursor, FIRST_STOP_EARLIEST_TIME)
    push({
      type: "STOP",
      stop: {
        ...stop,
        dayNumber: plan.dayNumber,
        order: idx + 1,
        estimatedArrivalTime: formatTime12(cursor),
      },
    })
    cursor = addMinutes(cursor, stop.estimatedDurationMinutes + TRAVEL_BUFFER_MINUTES)
    if (idx === lunchIdx) pushMeal("Lunch", LUNCH_EARLIEST_TIME)
  })

  // A day with no destinations still gets its lunch slot.
  if (plan.stops.length === 0) pushMeal("Lunch", LUNCH_EARLIEST_TIME)
  pushMeal("Dinner", DINNER_EARLIEST_TIME)

  if (plan.checkin) {
    cursor = laterOf(cursor, ACCOMMODATION_CHECKIN_EARLIEST_TIME)
    push({ type: "ACCOMMODATION_CHECKIN", estimatedTime: formatTime12(cursor), accommodation: plan.checkin })
  }

  return { dayNumber: plan.dayNumber, timeline }
}

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never

export interface TimelineAssemblyInput {
  numberOfDays: number
  stopsByDay: Map<number, GeneratedStop[]>
  mealsByDay: Map<number, Partial<Record<MealType, DiningRecommendation>>>
  /** Keyed by the day the night follows (night N = after day N). */
  accommodationByNight: Map<number, AccommodationRecommendation>
  /** A trip starting later today (#407): when Day 1 starts */
  firstDayStart?: string | null
}

/** Builds every day; a night's check-in closes day N and its check-out opens day N+1. */
export function buildTimeline(input: TimelineAssemblyInput): GeneratedDay[] {
  const days: GeneratedDay[] = []
  for (let day = 1; day <= input.numberOfDays; day++) {
    days.push(
      buildDayTimeline({
        dayNumber: day,
        stops: input.stopsByDay.get(day) ?? [],
        meals: input.mealsByDay.get(day) ?? {},
        checkout: input.accommodationByNight.get(day - 1) ?? null,
        checkin: input.accommodationByNight.get(day) ?? null,
        startTime: day === 1 ? input.firstDayStart : null,
      })
    )
  }
  return days
}

/**
 * Night numbers that get an accommodation slot: one per night between days
 * for a multi-day trip, or a single night after day 1 for a one-day trip
 * that still opted into an overnight stay (preserving the original
 * "max(1, days - 1) nights" pricing rule).
 */
export function accommodationNights(numberOfDays: number): number[] {
  const nights = Math.max(1, numberOfDays - 1)
  return Array.from({ length: nights }, (_, i) => i + 1)
}

// ─── Reading the timeline ────────────────────────────────────────────────────

export function stopsOfDay(day: GeneratedDay): GeneratedStop[] {
  return day.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : []))
}

export function allStops(days: GeneratedDay[]): GeneratedStop[] {
  return days.flatMap(stopsOfDay)
}

export function allMeals(days: GeneratedDay[]): Extract<TimelineEntry, { type: "MEAL" }>[] {
  return days.flatMap((d) => d.timeline.filter((e): e is Extract<TimelineEntry, { type: "MEAL" }> => e.type === "MEAL"))
}

export function allCheckins(
  days: GeneratedDay[]
): { afterDayNumber: number; accommodation: AccommodationRecommendation }[] {
  return days.flatMap((d) =>
    d.timeline.flatMap((e) =>
      e.type === "ACCOMMODATION_CHECKIN" ? [{ afterDayNumber: d.dayNumber, accommodation: e.accommodation }] : []
    )
  )
}

// ─── Totals ──────────────────────────────────────────────────────────────────

const round2 = (n: number) => Math.round(n * 100) / 100

/** Saved plans from before this date counted suggested meals in their total (#162). */
export const MEALS_LEFT_OUT_OF_TOTAL_SINCE = new Date("2026-11-18T00:00:00+08:00")

export function computeBudgetStatus(total: number, budget: number): BudgetStatus {
  if (budget <= 0) return "WITHIN_BUDGET" // no budget set (#162) — nothing to be over
  const ratio = budget > 0 ? total / budget : total > 0 ? Infinity : 0
  return ratio > 1 ? "OVER_BUDGET" : ratio > 0.85 ? "NEAR_LIMIT" : "WITHIN_BUDGET"
}

export type TimelineTotals = Pick<
  GeneratedItinerary,
  | "totalEntranceCost"
  | "totalTransportCost"
  | "totalActivityCost"
  | "totalMealCost"
  | "totalAccommodationCost"
  | "totalEstimatedCost"
  | "confirmedCost"
  | "estimatedCost"
  | "totalTripDistanceKm"
  | "budgetStatus"
>

/**
 * Every cost total is derived from the timeline itself, so whatever the
 * tourist currently sees (stops, selected activities, the chosen meal and
 * stay for each slot) is exactly what gets summed. Entrance fees, fares and
 * activity prices are "confirmed"; accommodation is "estimated"; suggested meals are
 * reported separately and left out of the total (#162).
 */
export function computeTimelineTotals(days: GeneratedDay[], groupSize: number, budget: number): TimelineTotals {
  const stops = allStops(days)
  const totalEntranceCost = stops.reduce((s, st) => s + st.entranceCost, 0)
  const totalTransportCost = stops.reduce((s, st) => s + st.transportCostFromPrevious, 0)
  const totalActivityCost = stops.reduce((s, st) => s + st.activityCost, 0)
  const totalMealCost = allMeals(days).reduce((s, m) => s + m.dining.estimatedCostPerPerson * groupSize, 0)
  const totalAccommodationCost = allCheckins(days).reduce((s, c) => s + c.accommodation.totalCost, 0)
  const confirmedCost = totalEntranceCost + totalTransportCost + totalActivityCost
  // Meal recommendations are optional suggestions: their prices are shown but never added to the
  // trip cost or checked against the budget (#162 §6, §9)
  const estimatedCost = totalAccommodationCost
  const totalEstimatedCost = confirmedCost + estimatedCost
  const totalTripDistanceKm = Math.round(stops.reduce((s, st) => s + (st.distanceFromPreviousKm ?? 0), 0) * 10) / 10
  return {
    totalEntranceCost: round2(totalEntranceCost),
    totalTransportCost: round2(totalTransportCost),
    totalActivityCost: round2(totalActivityCost),
    totalMealCost: round2(totalMealCost),
    totalAccommodationCost: round2(totalAccommodationCost),
    totalEstimatedCost: round2(totalEstimatedCost),
    confirmedCost: round2(confirmedCost),
    estimatedCost: round2(estimatedCost),
    totalTripDistanceKm,
    budgetStatus: computeBudgetStatus(totalEstimatedCost, budget),
  }
}

// ─── Saved (persisted) timeline snapshot ─────────────────────────────────────

export interface SavedMealEntry {
  dayNumber: number
  order: number
  meal: MealType
  name: string
  estimatedTime: string
  /** Whole-group cost for this meal. */
  cost: number
  diningId: string | null
}

export interface SavedAccommodationEntry {
  afterDayNumber: number
  name: string
  roomTypeName?: string
  /** Cost for this one night. */
  cost: number
  accommodationId: string | null
}

export function snapshotMeals(days: GeneratedDay[], groupSize: number): SavedMealEntry[] {
  return days.flatMap((d) =>
    d.timeline.flatMap((e) =>
      e.type === "MEAL"
        ? [{
            dayNumber: d.dayNumber,
            order: e.order,
            meal: e.meal,
            // (Never empty — the save schema requires a name.)
            name: e.dining.name.trim() || e.meal,
            estimatedTime: e.estimatedTime,
            cost: round2(e.dining.estimatedCostPerPerson * groupSize),
            diningId: e.dining.diningId ?? null,
          }]
        : []
    )
  )
}

export function snapshotAccommodation(days: GeneratedDay[]): SavedAccommodationEntry[] {
  return allCheckins(days).map((c) => ({
    afterDayNumber: c.afterDayNumber,
    name: c.accommodation.name.trim() || "Accommodation",
    roomTypeName: c.accommodation.roomTypeName,
    cost: round2(c.accommodation.totalCost),
    accommodationId: c.accommodation.id || null,
  }))
}

export type SavedTimelineItem<TStop> =
  | { type: "STOP"; stop: TStop }
  | { type: "MEAL"; meal: SavedMealEntry }
  | { type: "ACCOMMODATION_CHECKOUT"; accommodation: SavedAccommodationEntry }
  | { type: "ACCOMMODATION_CHECKIN"; accommodation: SavedAccommodationEntry }

/**
 * Re-interleaves a saved itinerary's stops with its meal/stay snapshot for one
 * day. Meal snapshots carry their timeline position; check-out always opened
 * the day and check-in always closed it, and stops fill the remaining
 * positions in their saved order — mirroring buildDayTimeline().
 */
export function mergeSavedDay<TStop>(
  dayNumber: number,
  stops: TStop[],
  meals: SavedMealEntry[],
  accommodation: SavedAccommodationEntry[]
): SavedTimelineItem<TStop>[] {
  const dayMeals = meals.filter((m) => m.dayNumber === dayNumber)
  const checkout = accommodation.find((a) => a.afterDayNumber === dayNumber - 1) ?? null
  const checkin = accommodation.find((a) => a.afterDayNumber === dayNumber) ?? null
  const mealsByOrder = new Map(dayMeals.map((m) => [m.order, m]))
  const total = stops.length + dayMeals.length + (checkout ? 1 : 0) + (checkin ? 1 : 0)

  const items: SavedTimelineItem<TStop>[] = []
  const usedMeals = new Set<SavedMealEntry>()
  let stopIdx = 0
  for (let pos = 1; pos <= total; pos++) {
    if (pos === 1 && checkout) {
      items.push({ type: "ACCOMMODATION_CHECKOUT", accommodation: checkout })
    } else if (pos === total && checkin) {
      items.push({ type: "ACCOMMODATION_CHECKIN", accommodation: checkin })
    } else if (mealsByOrder.has(pos)) {
      const meal = mealsByOrder.get(pos)!
      usedMeals.add(meal)
      items.push({ type: "MEAL", meal })
    } else if (stopIdx < stops.length) {
      items.push({ type: "STOP", stop: stops[stopIdx++] })
    }
  }
  // Defensive: anything a malformed snapshot left unplaced still gets shown.
  while (stopIdx < stops.length) items.push({ type: "STOP", stop: stops[stopIdx++] })
  for (const m of dayMeals) if (!usedMeals.has(m)) items.push({ type: "MEAL", meal: m })
  return items
}
