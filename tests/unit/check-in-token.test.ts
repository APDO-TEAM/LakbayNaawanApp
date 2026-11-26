import { describe, it, expect, beforeAll } from "vitest"
import { signCheckIn, verifyCheckIn, checkInReviewKey, CHECK_IN_REVIEW_DAYS } from "@/lib/security/check-in-token"

// #325: a review needs the signed check-in it follows
describe("check-in token", () => {
  beforeAll(() => { process.env.NEXTAUTH_SECRET = "test-secret" })
  const c = { log: "log123", spotId: "spot1", accommodationId: null }

  it("round-trips the check-in it was signed for", () => {
    expect(verifyCheckIn(signCheckIn(c))).toMatchObject(c)
  })

  it("rejects a missing, altered or forged token", () => {
    const t = signCheckIn(c)
    expect(verifyCheckIn(undefined)).toBeNull()
    expect(verifyCheckIn("nonsense")).toBeNull()
    const [body, mac] = t.split(".")
    const forged = Buffer.from(JSON.stringify({ ...c, spotId: "other", exp: 9e9 })).toString("base64url")
    expect(verifyCheckIn(`${forged}.${mac}`)).toBeNull()
    expect(verifyCheckIn(`${body}.${mac.slice(0, -2)}xx`)).toBeNull()
  })

  it(`expires after ${CHECK_IN_REVIEW_DAYS} days`, () => {
    const t = signCheckIn(c, Date.now() - (CHECK_IN_REVIEW_DAYS + 1) * 86400_000)
    expect(verifyCheckIn(t)).toBeNull()
  })

  it("gives one review key per check-in and service (so a second review can't be saved)", () => {
    expect(checkInReviewKey("log123", "SPOT")).toBe("checkin-log123-spot")
    expect(checkInReviewKey("log123", "ACCOMMODATION")).toBe("checkin-log123-stay")
  })
})
