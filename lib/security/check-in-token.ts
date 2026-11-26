import { createHmac, timingSafeEqual } from "crypto"

/**
 * #325: one QR for check-in and review. A successful QR check-in gets a signed token naming that
 * check-in record and the place it was at; a Tourist Spot or Accommodation review is accepted only
 * with a valid token for that same place. No account is needed — the token lives in the visitor's page.
 */
export interface CheckIn {
  /** The VisitorLog id */
  log: string
  spotId: string | null
  accommodationId: string | null
  /** Expiry, epoch seconds */
  exp: number
}

/** How long after checking in a visitor may still review it */
export const CHECK_IN_REVIEW_DAYS = 7

function secret() {
  const s = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET
  if (!s) throw new Error("NEXTAUTH_SECRET is not set")
  return s
}
const sign = (body: string) => createHmac("sha256", `check-in-review:${secret()}`).update(body).digest("base64url")

export function signCheckIn(c: Omit<CheckIn, "exp">, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...c, exp: Math.floor(now / 1000) + CHECK_IN_REVIEW_DAYS * 86400 })).toString("base64url")
  return `${body}.${sign(body)}`
}

/** The check-in behind a token, or null when it is missing, altered or expired. */
export function verifyCheckIn(token: unknown, now = Date.now()): CheckIn | null {
  if (typeof token !== "string" || token.length > 1000) return null
  const [body, mac] = token.split(".")
  if (!body || !mac) return null
  const expected = Buffer.from(sign(body))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as CheckIn
    if (typeof c.log !== "string" || typeof c.exp !== "number" || c.exp * 1000 < now) return null
    return c
  } catch {
    return null
  }
}

/** The unique submission key of the one review a check-in may have per service (no duplicates). */
export const checkInReviewKey = (log: string, kind: "SPOT" | "ACCOMMODATION") => `checkin-${log}-${kind === "SPOT" ? "spot" : "stay"}`
