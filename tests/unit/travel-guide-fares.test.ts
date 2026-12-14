import { describe, it, expect } from "vitest"
import { stepFare, totalFare, fareLabel } from "@/lib/utils/travel-guide-fares"
import { spotTravelGuideSchema } from "@/lib/validations/spot-travel-guide.schema"

describe("Travel Guide fares (#163/#164)", () => {
  it("uses the registered fare route's current fare", () => {
    expect(stepFare({ fare: 10, fareRoute: { fare: 25, isActive: true } })).toBe(25)
  })
  it("falls back to the step's own fare when the route is inactive or missing", () => {
    expect(stepFare({ fare: 10, fareRoute: { fare: 25, isActive: false } })).toBe(10)
    expect(stepFare({ fare: 10, fareRoute: null })).toBe(10)
  })
  it("never treats a missing fare as ₱0", () => {
    expect(stepFare({ fare: null })).toBeNull()
    expect(totalFare([{ fare: 20 }, { fare: null }])).toBeNull()
    expect(fareLabel(null)).toBe("Fare Not Available")
  })
  it("adds up the rides", () => {
    expect(totalFare([{ fare: 20 }, { fare: 0, fareRoute: { fare: 50, isActive: true } }])).toBe(70)
    expect(fareLabel(70)).toBe("₱70")
  })
  it("needs a spot and at least one complete step", () => {
    expect(spotTravelGuideSchema.safeParse({ spotId: "s", steps: [] }).success).toBe(false)
    const ok = spotTravelGuideSchema.safeParse({ spotId: "s", steps: [{ transportType: "BAJAJ", instruction: "Ride a Bajaj", boardingLocation: "Naawan Bus Terminal", dropOffLocation: "Junction" }] })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.steps[0].fare).toBeNull()
  })
})
