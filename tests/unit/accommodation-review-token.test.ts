import { describe, it, expect, vi, beforeEach } from "vitest"

const findUnique = vi.fn()
const createAccommodationFeedback = vi.fn().mockResolvedValue({ id: "fb1" })
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-forwarded-for", "1.2.3.4"]]) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { accommodation: { findUnique } } }))
vi.mock("@/lib/services/accommodation-feedback.service", () => ({ createAccommodationFeedback }))
vi.mock("@/lib/services/notifications.service", () => ({ notifyAdminsAndManager: vi.fn(), notifyManagers: vi.fn() }))
vi.mock("@/lib/logger", () => ({ logger: { warn: vi.fn() } }))
const reviewKeyForCheckIn = vi.fn()
vi.mock("@/lib/services/check-in-review.service", () => ({ reviewKeyForCheckIn }))

const { submitAccommodationFeedbackAction } = await import("@/app/(public)/accommodations/[slug]/actions")
const review = { rating: 5, comment: "Lovely stay", visitorName: "Ana" }

beforeEach(() => vi.clearAllMocks())

describe("accommodation reviews require the QR token (Revision Report v2 §4)", () => {
  it("rejects an unknown token without saving", async () => {
    findUnique.mockResolvedValue(null)
    const r = await submitAccommodationFeedbackAction("not-a-real-token", review)
    expect(r.success).toBe(false)
    expect(createAccommodationFeedback).not.toHaveBeenCalled()
  })

  it("resolves the accommodation from the token, never from a client-sent id", async () => {
    findUnique.mockResolvedValue({ id: "acc-beat", name: "BEAT Naawan Resort", managerId: null })
    reviewKeyForCheckIn.mockResolvedValue({ key: "checkin-log1-stay" })
    const r = await submitAccommodationFeedbackAction("tok123", review, undefined, "signed-check-in")
    expect(findUnique.mock.calls[0][0].where).toEqual({ reviewToken: "tok123" })
    expect(createAccommodationFeedback).toHaveBeenCalledWith(expect.objectContaining({ accommodationId: "acc-beat", rating: 5 }))
    expect(reviewKeyForCheckIn).toHaveBeenCalledWith("signed-check-in", "ACCOMMODATION", "acc-beat")
    expect(createAccommodationFeedback).toHaveBeenCalledWith(expect.objectContaining({ submissionKey: "checkin-log1-stay" }))
    expect(r.success).toBe(true)
  })

  it("#325: refuses a review without a valid check-in (or a second one for the same check-in), saving nothing", async () => {
    findUnique.mockResolvedValue({ id: "acc-beat", name: "BEAT Naawan Resort", managerId: null })
    reviewKeyForCheckIn.mockResolvedValue({ error: "Please check in first" })
    const r = await submitAccommodationFeedbackAction("tok123", review)
    expect(r).toEqual({ success: false, error: "Please check in first" })
    expect(createAccommodationFeedback).not.toHaveBeenCalled()
  })
})
