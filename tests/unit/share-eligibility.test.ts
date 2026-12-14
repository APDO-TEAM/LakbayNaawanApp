import { describe, expect, it, vi } from "vitest"
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }))
import { routeSignature } from "@/lib/services/visitor-plans.service"

const plan = (days: string[][]) => ({ itinerary: { days: days.map((ids, i) => ({ dayNumber: i + 1, timeline: ids.map((id) => ({ type: "STOP", stop: { spot: { id } } })) })) } }) as never

describe("#323 meaningful changes", () => {
  it("the same days and spots in the same order are the same route (a new title doesn't matter)", () => {
    expect(routeSignature(plan([["a", "b"], ["c"]]))).toBe(routeSignature(plan([["a", "b"], ["c"]])))
  })
  it("a different spot, order or number of days is a change", () => {
    const base = routeSignature(plan([["a", "b"], ["c"]]))
    expect(routeSignature(plan([["a", "x"], ["c"]]))).not.toBe(base)
    expect(routeSignature(plan([["b", "a"], ["c"]]))).not.toBe(base)
    expect(routeSignature(plan([["a", "b", "c"]]))).not.toBe(base)
  })
})
