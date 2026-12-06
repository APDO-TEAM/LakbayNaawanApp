/**
 * Same-day itineraries (#407): Philippine date and time, and whether today still has room for a trip.
 * Shared by the planner (which dates can be picked) and the server (Day 1's start and the final check).
 */

export const SAME_DAY_MESSAGE = "There is not enough time to complete your itinerary today. Please select tomorrow or a later date."
export const PAST_DATE_MESSAGE = "This start date has already passed. Please select today or a later date."
/** A trip day ends by 6:00 PM (the same limit the route planner uses) */
export const DAY_END_MINUTES = 18 * 60
/** The earliest a destination is visited (FIRST_STOP_EARLIEST_TIME) */
const FIRST_STOP_MINUTES = 8 * 60
/** Breakfast is suggested only when the day starts before 10:00 AM */
export const BREAKFAST_LATEST_MINUTES = 10 * 60
/** The shortest visit the planner schedules (Balanced pace) */
const DEFAULT_VISIT_MINUTES = 120

export interface ManilaNow { date: string; minutes: number }

/** The Philippine date ("YYYY-MM-DD") and minutes since midnight of a moment */
export function manilaParts(at: Date): ManilaNow {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(at).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`

/**
 * When Day 1 can start for a trip starting on `startDate`: now, rounded up to the next half hour, if the
 * trip starts today; otherwise null (the usual 7:00 AM start).
 */
export function firstDayStart(startDate: string, now: ManilaNow): string | null {
  if (startDate !== now.date) return null
  return hhmm(Math.min(Math.ceil(now.minutes / 30) * 30, 23 * 60 + 59))
}

/** Whether a trip starting today could still fit at least one destination (with breakfast first, if asked) */
export function todayStillPossible(now: ManilaNow, o: { meals?: boolean; visitMinutes?: number } = {}): boolean {
  let at = Math.ceil(now.minutes / 30) * 30
  if (o.meals && at < BREAKFAST_LATEST_MINUTES) at += 60
  return Math.max(at, FIRST_STOP_MINUTES) + (o.visitMinutes ?? DEFAULT_VISIT_MINUTES) <= DAY_END_MINUTES
}

/** The first date that can be picked: today while there's still time, otherwise tomorrow */
export function earliestStartDate(now: ManilaNow, o: { meals?: boolean } = {}): string {
  return todayStillPossible(now, o) ? now.date : addDays(now.date, 1)
}
