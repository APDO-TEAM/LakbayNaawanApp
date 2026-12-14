import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest"

const visitorLog = { findUnique: vi.fn() }
const feedback = { findUnique: vi.fn() }
const accommodationFeedback = { findUnique: vi.fn() }
vi.mock("@/lib/db/prisma", () => ({ prisma: { visitorLog, feedback, accommodationFeedback } }))
const { reviewKeyForCheckIn, NEEDS_CHECK_IN, ALREADY_REVIEWED } = await import("@/lib/services/check-in-review.service")
const { signCheckIn } = await import("@/lib/security/check-in-token")

// #325: reviews of tourist spots and accommodations follow a valid check-in, once per check-in
describe("reviewKeyForCheckIn", () => {
  beforeAll(() => { process.env.NEXTAUTH_SECRET = "test-secret" })
  beforeEach(() => { vi.resetAllMocks() })

  it("needs a check-in", async () => {
    expect(await reviewKeyForCheckIn(undefined, "SPOT", "spot1")).toEqual({ error: NEEDS_CHECK_IN })
  })

  it("needs the check-in to be at the place being reviewed", async () => {
    const t = signCheckIn({ log: "L1", spotId: "spot1", accommodationId: null })
    expect(await reviewKeyForCheckIn(t, "SPOT", "spot2")).toEqual({ error: NEEDS_CHECK_IN })
    expect(await reviewKeyForCheckIn(t, "ACCOMMODATION", "acc1")).toEqual({ error: NEEDS_CHECK_IN })
  })

  it("needs the check-in record to exist and be for that kind of visit", async () => {
    const t = signCheckIn({ log: "L1", spotId: "spot1", accommodationId: "acc1" })
    visitorLog.findUnique.mockResolvedValue(null)
    expect(await reviewKeyForCheckIn(t, "SPOT", "spot1")).toEqual({ error: NEEDS_CHECK_IN })
    visitorLog.findUnique.mockResolvedValue({ spotId: "spot1", accommodationId: null, visitType: "TOURIST_SPOT" })
    expect(await reviewKeyForCheckIn(t, "ACCOMMODATION", "acc1")).toEqual({ error: NEEDS_CHECK_IN })
  })

  it("allows one review per check-in and service", async () => {
    const t = signCheckIn({ log: "L1", spotId: "spot1", accommodationId: null })
    visitorLog.findUnique.mockResolvedValue({ spotId: "spot1", accommodationId: null, visitType: "TOURIST_SPOT" })
    feedback.findUnique.mockResolvedValue(null)
    expect(await reviewKeyForCheckIn(t, "SPOT", "spot1")).toEqual({ key: "checkin-L1-spot" })
    feedback.findUnique.mockResolvedValue({ id: "fb1" })
    expect(await reviewKeyForCheckIn(t, "SPOT", "spot1")).toEqual({ error: ALREADY_REVIEWED })
  })
})
