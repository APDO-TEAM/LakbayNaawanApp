import { describe, it, expect } from "vitest"
import { optimizeRoute, orderDay, type OptStop, type OptimizeInput, type Leg } from "@/lib/services/route-optimizer"

// A line of spots east of the start, 1 km apart (0.009° ≈ 1 km)
const at = (id: string, km: number, extra: Partial<OptStop> = {}): OptStop => ({ id, name: id, lat: 8.43, lng: 124.29 + km * 0.009, openingTime: null, closingTime: null, visitMinutes: 60, ...extra })
const start = { id: null, lat: 8.43, lng: 124.29 }
const byDistance = (from: { lat: number; lng: number }, to: OptStop): Leg => {
  const km = Math.abs(to.lng - from.lng) / 0.009 + Math.abs(to.lat - from.lat) / 0.009
  return { fare: Math.round(15 + km * 5), minutes: Math.round(5 + km * 3) }
}
const base = (stops: OptStop[], over: Partial<OptimizeInput> = {}): OptimizeInput => ({ start, stops, days: 1, priority: "SAVE_TIME", leg: byDistance, ...over })

describe("route optimizer (#162)", () => {
  it("orders stops to avoid backtracking, whatever order they were picked in", () => {
    const r = optimizeRoute(base([at("far", 3), at("near", 1), at("mid", 2)]))
    expect(r.days[0]).toEqual(["near", "mid", "far"])
  })

  it("keeps every selected spot", () => {
    const stops = ["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((id, i) => at(id, i + 1))
    const r = optimizeRoute(base(stops, { days: 2 }))
    expect(r.days.flat().sort()).toEqual(stops.map((s) => s.id).sort())
  })

  it("Save Money and Save Time can pick different orders", () => {
    // A→B is a long cheap walk; going to B first by a fast but expensive ride saves time
    const a = at("A", 1), b = at("B", 2)
    const leg = (from: { id: string | null }, to: OptStop): Leg => {
      const k = `${from.id ?? "start"}>${to.id}`
      const table: Record<string, Leg> = {
        "start>A": { fare: 10, minutes: 10 }, "A>B": { fare: 0, minutes: 60 },
        "start>B": { fare: 100, minutes: 5 }, "B>A": { fare: 100, minutes: 5 },
      }
      return table[k] ?? { fare: 50, minutes: 30 }
    }
    expect(orderDay([a, b], base([a, b], { leg, priority: "SAVE_MONEY" })).order.map((s) => s.id)).toEqual(["A", "B"])
    expect(orderDay([a, b], base([a, b], { leg, priority: "SAVE_TIME" })).order.map((s) => s.id)).toEqual(["B", "A"])
  })

  it("never counts a missing fare as free", () => {
    const a = at("A", 1), b = at("B", 1.5)
    const leg = (from: { id: string | null }, to: OptStop): Leg =>
      from.id === null && to.id === "B" ? { fare: null, minutes: 5 } : { fare: 20, minutes: 10 }
    const r = orderDay([a, b], base([a, b], { leg, priority: "SAVE_MONEY" }))
    expect(r.order[0].id).toBe("A") // the priced first ride wins over the "₱0" unknown one
    expect(r.score.unknown).toBe(0)
  })

  it("respects opening hours", () => {
    const early = at("closes-early", 3, { closingTime: "09:30" })
    const late = at("opens-late", 1, { openingTime: "10:00" })
    const r = optimizeRoute(base([late, early]))
    expect(r.days[0]).toEqual(["closes-early", "opens-late"])
    expect(r.warnings).toEqual([])
  })

  it("explains a stop that can't be reached in time instead of dropping it", () => {
    const r = optimizeRoute(base([at("x", 2, { closingTime: "08:05" })]))
    expect(r.days[0]).toEqual(["x"])
    expect(r.warnings[0]).toMatch(/x closes at 8:05 AM/)
  })

  it("groups nearby spots on the same day for multi-day trips", () => {
    const east = [at("e1", 1), at("e2", 2)]
    const west = [at("w1", -1), at("w2", -2)]
    const r = optimizeRoute(base([east[1], west[0], east[0], west[1]], { days: 2 }))
    const sets = r.days.map((d) => d.slice().sort().join(","))
    expect(sets).toContain("e1,e2")
    expect(sets).toContain("w1,w2")
  })
})
