import { describe, expect, it } from "vitest"
import { peakRange } from "@/lib/services/peak-visitors.service"

describe("#335 report date range", () => {
  const now = new Date("2026-11-26T04:00:00Z")
  it("flags a custom range whose end is before its start", () => {
    expect(peakRange({ range: "custom", from: "2026-11-20", to: "2026-11-10" }, now).invalid).toBe(true)
  })
  it("accepts a valid custom range, including a single day", () => {
    const r = peakRange({ range: "custom", from: "2026-11-10", to: "2026-11-20" }, now)
    expect(r.invalid).toBe(false)
    expect([r.key, r.fromDay, r.toDay]).toEqual(["custom", "2026-11-10", "2026-11-20"])
    expect(peakRange({ range: "custom", from: "2026-11-10", to: "2026-11-10" }, now).invalid).toBe(false)
  })
  it("an incomplete custom range is not an error (This Year)", () => {
    const r = peakRange({ range: "custom", from: "2026-11-10" }, now)
    expect([r.key, r.invalid]).toEqual(["year", false])
  })
})
