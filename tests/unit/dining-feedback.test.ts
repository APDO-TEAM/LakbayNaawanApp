import { describe, it, expect, vi, beforeEach } from "vitest"

const findMany = vi.fn().mockResolvedValue([])
const count = vi.fn().mockResolvedValue(0)
vi.mock("@/lib/db/prisma", () => ({ prisma: { diningFeedback: { findMany, count } } }))

const { getDiningFeedback } = await import("@/lib/services/dining-feedback.service")

describe("getDiningFeedback", () => {
  beforeEach(() => {
    findMany.mockClear()
    count.mockClear()
  })

  it("filters to approved reviews in the query when approvedOnly is set", async () => {
    await getDiningFeedback({ diningId: "d1", approvedOnly: true, page: 2, pageSize: 6 })
    const args = findMany.mock.calls[0][0]
    expect(args.where.AND).toContainEqual({ isApproved: true })
    expect(args.where.AND).toContainEqual({ diningId: "d1" })
    expect(args.skip).toBe(6)
    expect(args.take).toBe(6)
    // The total used for "Showing x of N" is counted with the same filter.
    expect(count.mock.calls[0][0].where.AND).toContainEqual({ isApproved: true })
  })

  it("keeps all statuses for the admin/manager moderation lists", async () => {
    await getDiningFeedback({ diningId: "d1" })
    expect(findMany.mock.calls[0][0].where.AND).not.toContainEqual({ isApproved: true })
  })
})
