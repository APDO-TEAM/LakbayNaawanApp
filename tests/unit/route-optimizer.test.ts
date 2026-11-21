import { describe, it, expect } from "vitest"
import { optimizeRoute, orderStops, type OptStop, type OptimizeInput, type Leg } from "@/lib/services/route-optimizer"
import { routeOrderSchema } from "@/lib/validations/itinerary.schema"

// A line of spots east of the start, 1 km apart (0.009° ≈ 1 km)
const at = (id: string, km: number, extra: Partial<OptStop> = {}): OptStop => ({ id, name: id, lat: 8.43, lng: 124.29 + km * 0.009, openingTime: null, closingTime: null, visitMinutes: 60, ...extra })
const start = { id: null, lat: 8.43, lng: 124.29 }
const byDistance = (from: { lat: number; lng: number }, to: OptStop): Leg => {
  const km = Math.abs(to.lng - from.lng) / 0.009 + Math.abs(to.lat - from.lat) / 0.009
  return { fare: Math.round(15 + km * 5), minutes: Math.round(5 + km * 3) }
}
const base = (stops: OptStop[], over: Partial<OptimizeInput> = {}): OptimizeInput => ({ start, stops, days: 1, priority: "NEARBY_FIRST", leg: byDistance, ...over })

describe("Route Order Preference (#265)", () => {
  it("Nearby First: nearest to farthest from the terminal, whatever order they were picked in", () => {
    expect(optimizeRoute(base([at("far", 3), at("near", 1), at("mid", 2)])).days[0]).toEqual(["near", "mid", "far"])
  })

  it("Farthest First: farthest to nearest", () => {
    expect(optimizeRoute(base([at("near", 1), at("far", 3), at("mid", 2)], { priority: "FARTHEST_FIRST" })).days[0]).toEqual(["far", "mid", "near"])
  })

  it("measures from the Naawan Bus Terminal even when the trip starts elsewhere", () => {
    const terminal = { lat: 8.43, lng: 124.29 + 4 * 0.009 } // next to "far"
    expect(orderStops([at("near", 1), at("far", 3.5)], "NEARBY_FIRST", terminal).map((s) => s.id)).toEqual(["far", "near"])
  })

  it("over several days keeps the order: Day 1 gets the nearest (or farthest) ones", () => {
    const stops = ["a", "b", "c", "d", "e"].map((id, i) => at(id, i + 1))
    expect(optimizeRoute(base(stops, { days: 2 })).days).toEqual([["a", "b", "c"], ["d", "e"]])
    expect(optimizeRoute(base(stops, { days: 2, priority: "FARTHEST_FIRST" })).days).toEqual([["e", "d", "c"], ["b", "a"]])
  })

  it("keeps every selected spot", () => {
    const stops = ["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((id, i) => at(id, i + 1))
    expect(optimizeRoute(base(stops, { days: 3 })).days.flat().sort()).toEqual(stops.map((s) => s.id).sort())
  })

  it("never counts a missing fare as free", () => {
    const leg = (): Leg => ({ fare: null, minutes: 5 })
    expect(optimizeRoute(base([at("a", 1), at("b", 2)], { leg })).unknownFares).toBe(2)
  })

  it("explains a stop that can't be reached in time instead of dropping it", () => {
    const r = optimizeRoute(base([at("x", 2, { closingTime: "08:05" })]))
    expect(r.days[0]).toEqual(["x"])
    expect(r.warnings[0]).toMatch(/x closes at 8:05 AM/)
  })

  it("old Save Money / Save Time requests read as Nearby First", () => {
    expect(routeOrderSchema.parse("SAVE_MONEY")).toBe("NEARBY_FIRST")
    expect(routeOrderSchema.parse("SAVE_TIME")).toBe("NEARBY_FIRST")
    expect(routeOrderSchema.parse("FARTHEST_FIRST")).toBe("FARTHEST_FIRST")
    expect(routeOrderSchema.safeParse("FASTEST").success).toBe(false)
  })
})
