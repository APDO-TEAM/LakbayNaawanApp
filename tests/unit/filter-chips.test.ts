import { describe, expect, it } from "vitest"
import { accommodationTypeChips, diningTagChips } from "@/lib/utils/filter-chips"

describe("#281 filter chips", () => {
  it("dining: drops meal types and duplicates (keeps the most used); keeps every other tag", () => {
    const tags = [
      { id: "1", name: "Breakfast", _count: { dining: 4 } },
      { id: "2", name: "Café", _count: { dining: 2 } },
      { id: "3", name: "Cafe", _count: { dining: 5 } },
      { id: "4", name: "Seafood", _count: { dining: 3 } },
      { id: "5", name: "Halal", _count: { dining: 0 } },
      { id: "6", name: " lunch ", _count: { dining: 1 } },
      { id: "7", name: "Vegan-Friendly", _count: { dining: 1 } },
    ]
    expect(diningTagChips(tags).map((t) => t.id)).toEqual(["3", "5", "4", "7"])
  })
  it("accommodation: each type once, no blanks", () => {
    expect(accommodationTypeChips(["Resort", "Inn", "resort", " Inn ", "", null, "Beach  Resort", "Lodge"])).toEqual(["Beach Resort", "Inn", "Lodge", "Resort"])
  })
})
