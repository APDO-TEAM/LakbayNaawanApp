import { describe, it, expect } from "vitest"
import { searchAll } from "@/lib/services/search.service"

describe("searchAll", () => {
  it("returns empty results without querying the database for an empty query", async () => {
    const result = await searchAll("")
    expect(result).toEqual({
      destinations: [],
      dining: [],
      accommodations: [],
      activities: [],
      total: 0,
    })
  })

  it("returns empty results for a whitespace-only query", async () => {
    const result = await searchAll("   ")
    expect(result.total).toBe(0)
  })
})
