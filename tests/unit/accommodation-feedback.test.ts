import { describe, it, expect, vi } from "vitest"

const findMany = vi.fn().mockResolvedValue([])
const count = vi.fn().mockResolvedValue(0)
vi.mock("@/lib/db/prisma", () => ({ prisma: { accommodationFeedback: { findMany, count } } }))
const { getAccommodationFeedback } = await import("@/lib/services/accommodation-feedback.service")

describe("getAccommodationFeedback", () => {
  it("filters approved reviews in the query (and the count) for the public page", async () => {
    await getAccommodationFeedback({ accommodationId: "a1", approvedOnly: true, pageSize: 6 })
    expect(findMany.mock.calls[0][0].where.AND).toContainEqual({ isApproved: true })
    expect(count.mock.calls[0][0].where.AND).toContainEqual({ isApproved: true })
  })
})
