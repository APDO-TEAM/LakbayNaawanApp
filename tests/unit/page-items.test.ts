import { describe, expect, it } from "vitest"
import { pageItems } from "@/lib/utils/page-items"

describe("pageItems (#405)", () => {
  const show = (p: number, t: number) => pageItems(p, t).map((x) => (x === "gap" ? "…" : x)).join(" ")
  it("shows the first, last and nearby pages", () => {
    expect(show(1, 36)).toBe("1 2 3 … 36")
    expect(show(3, 36)).toBe("1 2 3 4 … 36")
    expect(show(4, 36)).toBe("1 2 3 4 5 … 36")
    expect(show(18, 36)).toBe("1 … 17 18 19 … 36")
    expect(show(36, 36)).toBe("1 … 34 35 36")
  })
  it("has no dots when every page fits, and handles out-of-range pages", () => {
    expect(show(1, 1)).toBe("1")
    expect(show(1, 2)).toBe("1 2")
    expect(show(1, 5)).toBe("1 2 3 4 5")
    expect(show(99, 5)).toBe("1 2 3 4 5")
    expect(show(0, 0)).toBe("1")
  })
  it("never shows more than 7 items, always in order with the current page", () => {
    for (let t = 1; t <= 60; t++) for (let p = 1; p <= t; p++) {
      const items = pageItems(p, t), nums = items.filter((x) => x !== "gap") as number[]
      expect(items.length).toBeLessThanOrEqual(7)
      expect(nums).toEqual([...new Set(nums)].sort((a, b) => a - b))
      expect(nums).toEqual(expect.arrayContaining([1, p, t]))
    }
  })
})
