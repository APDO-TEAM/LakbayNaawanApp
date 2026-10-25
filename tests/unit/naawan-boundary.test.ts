import { describe, it, expect } from "vitest"
import { isWithinNaawan, getBarangayAt, NAAWAN_BARANGAY_RINGS } from "@/lib/utils/geo"

// Revision Report v3 §5: Linangkayan and every valid Naawan place must be inside.
describe("Naawan boundary", () => {
  it("includes Linangkayan (the OSM village point and places saved there)", () => {
    expect(getBarangayAt(8.4112374, 124.2912107)).toBe("Linangkayan")
    expect(getBarangayAt(8.42096930107711, 124.289062313529)).toBe("Linangkayan") // Naawan Town Hall
    expect(getBarangayAt(8.4189701914786, 124.288182684126)).toBe("Linangkayan") // La Concepcion Beach Resort
  })

  it("keeps existing establishments near the simplified edges", () => {
    expect(isWithinNaawan(8.43236558191943, 124.287029101059)).toBe(true) // Naawan Boulevard, shoreline
    expect(getBarangayAt(8.38792927460738, 124.387886959193)).toBe("Lubilan") // Bolyok Spring
  })

  it("still rejects neighbouring towns and far-away places", () => {
    expect(isWithinNaawan(8.404, 124.287)).toBe(false) // Manticao town center
    expect(isWithinNaawan(8.499, 124.292)).toBe(false) // Initao town center
    expect(isWithinNaawan(14.5995, 120.9842)).toBe(false) // Manila
  })

  it("draws all 10 barangays on the map, including both parts of Linangkayan", () => {
    expect(NAAWAN_BARANGAY_RINGS.length).toBe(11)
  })
})
