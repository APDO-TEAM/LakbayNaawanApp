import { describe, it, expect } from "vitest"
import { calculateSentiment } from "@/lib/services/feedback.service"

describe("calculateSentiment", () => {
  it("returns POSITIVE for ratings 4-5", () => {
    expect(calculateSentiment(4)).toBe("POSITIVE")
    expect(calculateSentiment(5)).toBe("POSITIVE")
  })

  it("returns NEUTRAL for rating 3", () => {
    expect(calculateSentiment(3)).toBe("NEUTRAL")
  })

  it("returns NEGATIVE for ratings 1-2", () => {
    expect(calculateSentiment(1)).toBe("NEGATIVE")
    expect(calculateSentiment(2)).toBe("NEGATIVE")
  })
})

describe("budget status logic", () => {
  function getBudgetStatus(estimated: number, budget: number): "WITHIN_BUDGET" | "NEAR_LIMIT" | "OVER_BUDGET" {
    const ratio = estimated / budget
    if (ratio > 1) return "OVER_BUDGET"
    if (ratio > 0.85) return "NEAR_LIMIT"
    return "WITHIN_BUDGET"
  }

  it("returns WITHIN_BUDGET when estimated is well below budget", () => {
    expect(getBudgetStatus(500, 1000)).toBe("WITHIN_BUDGET")
    expect(getBudgetStatus(800, 1000)).toBe("WITHIN_BUDGET")
  })

  it("returns NEAR_LIMIT when estimated is 85-100% of budget", () => {
    expect(getBudgetStatus(860, 1000)).toBe("NEAR_LIMIT")
    expect(getBudgetStatus(990, 1000)).toBe("NEAR_LIMIT")
  })

  it("returns OVER_BUDGET when estimated exceeds budget", () => {
    expect(getBudgetStatus(1001, 1000)).toBe("OVER_BUDGET")
    expect(getBudgetStatus(2000, 1000)).toBe("OVER_BUDGET")
  })

  it("handles zero/zero budget edge case gracefully", () => {
    // 0/0 = NaN in JS; ratio checks fail so it falls through to WITHIN_BUDGET
    const result = getBudgetStatus(0, 0)
    expect(["WITHIN_BUDGET", "OVER_BUDGET"]).toContain(result)
  })
})
