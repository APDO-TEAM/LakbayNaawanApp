const day = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "long", day: "numeric", year: "numeric" })

/** "December 1, 2026" or "November 8 – December 3, 2026" (Manila time). */
export function eventDates(startAt: Date, endAt: Date): string {
  const a = day(startAt), b = day(endAt)
  if (a === b) return a
  const sameYear = startAt.getFullYear() === endAt.getFullYear()
  return `${sameYear ? a.replace(/, \d{4}$/, "") : a} – ${b}`
}

export const hasEnded = (endAt: Date) => endAt.getTime() < Date.now()
