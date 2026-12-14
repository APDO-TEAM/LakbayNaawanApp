import { describe, expect, it } from "vitest"
import { toMinutes } from "@/lib/services/route-optimizer"

// #251: "5:00 PM" closes at 17:00, not 05:00
describe("route optimizer opening hours", () => {
  it("reads 24-hour and AM/PM times", () => {
    expect(toMinutes("17:00", 0)).toBe(17 * 60)
    expect(toMinutes("5:00 PM", 0)).toBe(17 * 60)
    expect(toMinutes("8:00 AM", 0)).toBe(8 * 60)
    expect(toMinutes("12:30 PM", 0)).toBe(12 * 60 + 30)
    expect(toMinutes("12:00 AM", 0)).toBe(0)
    expect(toMinutes(" 6:15pm ", 0)).toBe(18 * 60 + 15)
  })
  it("falls back when missing or unreadable", () => {
    expect(toMinutes(null, 99)).toBe(99)
    expect(toMinutes("noon", 99)).toBe(99)
  })
})
