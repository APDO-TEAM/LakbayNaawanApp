import { describe, it, expect } from "vitest"
import { composeAddress, normalizePurok, purokOf } from "@/lib/utils/naawan-address"

// #329: the address is built from the map's parts and the visitor's corrections
describe("Naawan address", () => {
  it("builds the complete address from Purok and Barangay", () => {
    expect(composeAddress({ purok: "Purok 4", barangay: "Maputi" })).toBe("Purok 4, Brgy. Maputi, Naawan, Misamis Oriental")
    expect(composeAddress({ purok: "", barangay: "Poblacion" })).toBe("Brgy. Poblacion, Naawan, Misamis Oriental")
    expect(composeAddress({ purok: "", barangay: "" })).toBe("Naawan, Misamis Oriental")
  })
  it("writes the Purok one way", () => {
    for (const raw of ["Purok 4", "purok-4", "Prk. 4", "P-4", "PUROK4"]) expect(normalizePurok(raw)).toBe("Purok 4")
    expect(normalizePurok("Purok 2A")).toBe("Purok 2A")
    expect(normalizePurok("Sitio Lumbia")).toBe("Sitio Lumbia")
  })
  it("reads the Purok back from a saved address", () => {
    expect(purokOf("Purok-4, Maputi, Naawan, Misamis Oriental")).toBe("Purok 4")
    expect(purokOf("Brgy. Poblacion, Naawan, Misamis Oriental")).toBe("")
    expect(purokOf(null)).toBe("")
  })
})
