import { describe, it, expect, vi } from "vitest"

vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))
vi.mock("@/lib/services/tourist-notifications.service", () => ({ notifySavedPlaceUpdate: vi.fn(), SPOT_WATCH_SELECT: {} }))
vi.mock("@/lib/services/itinerary.service", () => ({ NAAWAN_BUS_TERMINAL_SLUG: "naawan-bus-terminal" }))
const { snapshotWithoutSpot } = await import("@/lib/services/tourist-spots.service")

describe("permanent delete cleans saved plans (#189)", () => {
  it("drops the spot from the plan's picks and timeline and renumbers the rest", () => {
    const stop = (id: string, order: number) => ({ type: "STOP", stop: { spot: { id }, order } })
    const snap = {
      version: 1,
      picks: [{ spotId: "a", dayNumber: 1 }, { spotId: "x", dayNumber: 1 }, { spotId: "b", dayNumber: 1 }],
      itinerary: { generationNotes: ["old"], days: [{ dayNumber: 1, timeline: [stop("a", 1), { type: "MEAL" }, stop("x", 2), stop("b", 3)] }] },
    }
    const out = snapshotWithoutSpot(snap, "x", "Gone Spot") as typeof snap
    expect(out.picks.map((p) => p.spotId)).toEqual(["a", "b"])
    expect(out.itinerary.days[0].timeline).toEqual([stop("a", 1), { type: "MEAL" }, stop("b", 2)])
    expect(out.itinerary.generationNotes[0]).toMatch(/Gone Spot was removed/)
    expect(out.itinerary.generationNotes[1]).toBe("old")
  })
  it("leaves an empty snapshot alone", () => {
    expect(snapshotWithoutSpot(null, "x", "X")).toBeNull()
  })
})
