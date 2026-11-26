/**
 * #365: one check for every report period — Monthly, Quarterly and Custom — used by the form (to block
 * the button and say why, right away) and by the server (so an invalid period never makes a report).
 * Reports cover 2020 up to today; nothing in the future, and a range never ends before it starts.
 */
export const REPORT_FIRST_YEAR = 2020
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/** Today in Naawan (YYYY-MM-DD) */
export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(now)
}

export interface ReportPeriod {
  type: "MONTHLY" | "QUARTERLY" | "CUSTOM"
  year?: number
  month?: number
  quarter?: number
  dateFrom?: string
  dateTo?: string
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))

/** Why this period can't be reported on, or null when it's valid. */
export function reportPeriodError(p: ReportPeriod, today = manilaToday()): string | null {
  const thisYear = Number(today.slice(0, 4)), thisMonth = Number(today.slice(5, 7))
  if (p.type === "CUSTOM") {
    if (!p.dateFrom || !p.dateTo) return "Choose both a From date and a To date."
    if (!isDate(p.dateFrom) || !isDate(p.dateTo)) return "Please enter valid dates."
    if (p.dateFrom > today || p.dateTo > today) return "Dates can't be in the future. Choose dates up to today."
    if (p.dateFrom < `${REPORT_FIRST_YEAR}-01-01`) return `Reports start from January 1, ${REPORT_FIRST_YEAR}.`
    if (p.dateFrom > p.dateTo) return "Please select a valid date range. The To date can't be earlier than the From date."
    return null
  }
  const year = p.year
  if (!year || !Number.isInteger(year) || year < REPORT_FIRST_YEAR || year > thisYear) return `Choose a year from ${REPORT_FIRST_YEAR} to ${thisYear}.`
  if (p.type === "MONTHLY") {
    if (!p.month || p.month < 1 || p.month > 12) return "Choose a month."
    if (year === thisYear && p.month > thisMonth) return `${MONTHS[p.month - 1]} ${year} hasn't started yet. Choose a past or the current month.`
    return null
  }
  if (!p.quarter || p.quarter < 1 || p.quarter > 4) return "Choose a quarter."
  if (year === thisYear && (p.quarter - 1) * 3 + 1 > thisMonth) return `Q${p.quarter} ${year} hasn't started yet. Choose a past or the current quarter.`
  return null
}
