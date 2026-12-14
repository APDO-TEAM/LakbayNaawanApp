import { describe, it, expect, vi } from "vitest"
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))
const { startsAtHub } = await import("@/lib/services/itinerary.service")

describe("startsAtHub (#183)", () => {
  const hub = { lat: 8.4335, lng: 124.2925 }
  it("is the terminal when no starting point was pinned", () => {
    expect(startsAtHub(undefined, undefined, hub)).toBe(true)
  })
  it("is the terminal when the pinned point is the terminal (quick choice / Plan My Itinerary)", () => {
    expect(startsAtHub(8.4335, 124.2925, hub)).toBe(true)
    expect(startsAtHub(8.4340, 124.2928, hub)).toBe(true) // a few dozen metres off
  })
  it("is not the terminal for a starting point elsewhere", () => {
    expect(startsAtHub(8.4327, 124.2919 + 0.01, hub)).toBe(false) // ~1 km away
  })
  it("never without a terminal record", () => {
    expect(startsAtHub(undefined, undefined, null)).toBe(false)
  })
})
