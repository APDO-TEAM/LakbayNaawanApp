import { describe, it, expect } from "vitest"
import { reportPeriodError } from "@/lib/utils/report-period"
import { reportFiltersSchema } from "@/lib/validations/report.schema"

// #365: reports only for real, past-or-current periods; ranges never end before they start
const today = "2026-11-27"
describe("reportPeriodError", () => {
  it("accepts past and current periods", () => {
    expect(reportPeriodError({ type: "MONTHLY", year: 2026, month: 11 }, today)).toBeNull()
    expect(reportPeriodError({ type: "MONTHLY", year: 2025, month: 12 }, today)).toBeNull()
    expect(reportPeriodError({ type: "QUARTERLY", year: 2026, quarter: 4 }, today)).toBeNull()
    expect(reportPeriodError({ type: "CUSTOM", dateFrom: "2026-11-01", dateTo: "2026-11-27" }, today)).toBeNull()
  })
  it("blocks future months, quarters and years", () => {
    expect(reportPeriodError({ type: "MONTHLY", year: 2026, month: 12 }, today)).toMatch(/hasn't started yet/)
    expect(reportPeriodError({ type: "MONTHLY", year: 2027, month: 1 }, today)).toMatch(/Choose a year from 2020 to 2026/)
    expect(reportPeriodError({ type: "QUARTERLY", year: 2027, quarter: 1 }, today)).toMatch(/Choose a year/)
    expect(reportPeriodError({ type: "MONTHLY", year: 2019, month: 5 }, today)).toMatch(/Choose a year/)
  })
  it("blocks future dates and ranges that end before they start", () => {
    expect(reportPeriodError({ type: "CUSTOM", dateFrom: "2026-11-20", dateTo: "2026-12-01" }, today)).toMatch(/can't be in the future/)
    expect(reportPeriodError({ type: "CUSTOM", dateFrom: "2026-11-20", dateTo: "2026-11-10" }, today)).toMatch(/valid date range/)
    expect(reportPeriodError({ type: "CUSTOM", dateFrom: "2026-11-20" }, today)).toMatch(/both/)
  })
  it("the server refuses an invalid period", () => {
    expect(reportFiltersSchema.safeParse({ type: "CUSTOM", dateFrom: "2026-11-20", dateTo: "2026-11-10" }).success).toBe(false)
    expect(reportFiltersSchema.safeParse({ type: "MONTHLY", year: 2099, month: 1 }).success).toBe(false)
  })
})
