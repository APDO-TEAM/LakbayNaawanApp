import { describe, expect, it } from "vitest"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { PH_PROVINCES, findProvince } from "@/lib/constants/provinces"

const base = { visitorName: "Juan", groupSize: 2, maleCount: 1, femaleCount: 1, residence: "Cagayan de Oro City" }
describe("#324 province", () => {
  it("lists every province once, Metro Manila included", () => {
    expect(PH_PROVINCES).toHaveLength(83)
    expect(new Set(PH_PROVINCES).size).toBe(83)
    expect(PH_PROVINCES).toContain("Misamis Oriental")
  })
  it("a visitor from the Philippines must pick a listed province", () => {
    expect(visitorLogSchema.safeParse({ ...base }).success).toBe(false)
    expect(visitorLogSchema.safeParse({ ...base, province: "Misamis Orientale" }).success).toBe(false)
    expect(visitorLogSchema.safeParse({ ...base, province: "Misamis Oriental" }).success).toBe(true)
    expect(visitorLogSchema.safeParse({ ...base, province: "misamis oriental", country: "Philippines" }).success).toBe(true)
  })
  it("a foreign visitor doesn't need one", () => {
    expect(visitorLogSchema.safeParse({ ...base, country: "Japan" }).success).toBe(true)
  })
  it("finds the listed spelling", () => {
    expect(findProvince("cebu")).toBe("Cebu")
    expect(findProvince("Atlantis")).toBeNull()
  })
})
