import { describe, expect, it } from "vitest"
import { addDays, earliestStartDate, firstDayStart, manilaParts, todayStillPossible } from "@/lib/utils/manila-time"
import { buildDayTimeline } from "@/lib/services/itinerary-timeline"

// 2026-12-06 in the Philippines (UTC+8)
const at = (hhmm: string) => manilaParts(new Date(`2026-12-06T${hhmm}:00+08:00`))

describe("same-day itineraries (#407)", () => {
  it("reads the Philippine date and time", () => {
    expect(at("17:59")).toEqual({ date: "2026-12-06", minutes: 17 * 60 + 59 })
    expect(manilaParts(new Date("2026-12-05T16:30:00Z"))).toEqual({ date: "2026-12-06", minutes: 30 }) // already the 6th in PH
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
  })
  it("starts Day 1 at the next half hour when the trip is today, and at the usual time otherwise", () => {
    expect(firstDayStart("2026-12-06", at("10:07"))).toBe("10:30")
    expect(firstDayStart("2026-12-06", at("10:30"))).toBe("10:30")
    expect(firstDayStart("2026-12-07", at("10:07"))).toBeNull()
  })
  it("allows today only while a destination still fits before 6:00 PM", () => {
    expect(todayStillPossible(at("06:00"))).toBe(true)
    expect(todayStillPossible(at("15:30"))).toBe(true) // 3:30 PM + 2 h = 5:30 PM
    expect(todayStillPossible(at("16:01"))).toBe(false) // starts 4:30 PM, ends 6:30 PM
    expect(earliestStartDate(at("17:59"))).toBe("2026-12-07")
    expect(earliestStartDate(at("09:00"))).toBe("2026-12-06")
  })
  it("lays Day 1 out from its start time, without breakfast after 10:00 AM", () => {
    const stop = { spot: { id: "a" }, estimatedDurationMinutes: 120 } as never
    const late = buildDayTimeline({ dayNumber: 1, stops: [stop], meals: { Breakfast: { meal: "Breakfast" } as never }, checkout: null, checkin: null, startTime: "13:30" })
    expect(late.timeline.map((e) => e.type)).toEqual(["STOP"])
    expect((late.timeline[0] as { stop: { estimatedArrivalTime: string } }).stop.estimatedArrivalTime).toBe("1:30 PM")
    const early = buildDayTimeline({ dayNumber: 1, stops: [stop], meals: { Breakfast: { meal: "Breakfast" } as never }, checkout: null, checkin: null })
    expect(early.timeline.map((e) => e.type)).toEqual(["MEAL", "STOP"])
    expect((early.timeline[1] as { stop: { estimatedArrivalTime: string } }).stop.estimatedArrivalTime).toBe("8:00 AM")
  })
})
