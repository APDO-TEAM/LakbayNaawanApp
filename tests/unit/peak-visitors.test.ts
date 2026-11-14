import { describe, it, expect, vi } from "vitest"
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))
const { peakRange, summarizePeaks, manilaDay } = await import("@/lib/services/peak-visitors.service")

const at = (manila: string, groupSize = 1) => ({ visitedAt: new Date(`${manila}+08:00`), groupSize })

describe("Peak Visitor Analytics (#167)", () => {
  it("uses the Manila date of a check-in", () => {
    expect(manilaDay(new Date("2026-11-13T16:30:00Z"))).toBe("2026-11-14") // 12:30 AM Nov 14 in Manila
  })

  it("builds This Week (Mon–Sun), This Month and This Year in Manila time", () => {
    const now = new Date("2026-11-14T02:00:00Z") // Saturday, Nov 14, 10 AM Manila
    expect(peakRange({ range: "week" }, now)).toMatchObject({ key: "week", fromDay: "2026-11-09", toDay: "2026-11-15", label: "This Week" })
    expect(peakRange({ range: "month" }, now)).toMatchObject({ fromDay: "2026-11-01", toDay: "2026-11-30" })
    expect(peakRange({}, now)).toMatchObject({ key: "year", fromDay: "2026-01-01", toDay: "2026-12-31" })
    expect(peakRange({ range: "month" }, new Date("2026-12-20T02:00:00Z"))).toMatchObject({ fromDay: "2026-12-01", toDay: "2026-12-31" })
    // the range starts and ends at Manila midnight
    expect(peakRange({ range: "month" }, now).from.toISOString()).toBe("2026-10-31T16:00:00.000Z")
    expect(peakRange({ range: "month" }, now).to.toISOString()).toBe("2026-11-30T16:00:00.000Z")
  })

  it("accepts a valid custom range and falls back to This Year otherwise", () => {
    expect(peakRange({ range: "custom", from: "2026-08-01", to: "2026-08-07" })).toMatchObject({ key: "custom", fromDay: "2026-08-01", toDay: "2026-08-07", label: "August 1, 2026 – August 7, 2026" })
    for (const bad of [{ from: "2026-08-07", to: "2026-08-01" }, { from: "x", to: "2026-08-01" }, {}]) expect(peakRange({ range: "custom", ...bad }).key).toBe("year")
  })

  it("finds the busiest weekday, date and month from the records, by headcount", () => {
    const range = { fromDay: "2026-08-01", toDay: "2026-09-30" }
    const s = summarizePeaks([
      at("2026-08-01T10:00:00", 4),  // Saturday
      at("2026-08-08T09:00:00", 6),  // Saturday
      at("2026-08-08T15:00:00", 5),  // same Saturday → Aug 8 = 11
      at("2026-08-12T11:00:00", 9),  // Wednesday
      at("2026-09-05T23:30:00", 3),  // Saturday, late evening Manila
      at("2026-10-01T00:30:00", 50), // outside the range
    ], range)
    expect(s.totalVisitors).toBe(27)
    expect(s.busiestWeekday).toEqual({ label: "Saturday", visitors: 18 })
    expect(s.busiestDate).toEqual({ label: "August 8, 2026", visitors: 11 })
    expect(s.busiestMonth).toEqual({ label: "August 2026", visitors: 24 })
    expect(s.daily).toHaveLength(61) // every day of the range, including empty ones
    expect(s.daily.find((d) => d.day === "2026-08-08")).toMatchObject({ label: "Aug 8", visitors: 11 })
    expect(s.monthly).toEqual([{ month: "2026-08", label: "Aug 2026", visitors: 24 }, { month: "2026-09", label: "Sep 2026", visitors: 3 }])
  })

  it("has no busiest values when there are no records", () => {
    const s = summarizePeaks([], { fromDay: "2026-11-09", toDay: "2026-11-15" })
    expect(s).toMatchObject({ totalVisitors: 0, busiestWeekday: null, busiestDate: null, busiestMonth: null })
    expect(s.daily).toHaveLength(7)
  })
})
