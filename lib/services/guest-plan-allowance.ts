import { createHmac, randomBytes, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"
import { auth } from "@/lib/auth/auth"
import { getTouristSession } from "@/lib/auth/tourist-auth"

// Guest one-free-plan (#162 §11). A guest may create one itinerary without signing in; another
// separate plan asks them to sign in. Kept on the server in a signed, httpOnly cookie that names the
// guest's plan ("plan token"):
//  - previewing a ready-made theme never counts;
//  - accepting a ready-made plan or generating one from chosen spots claims the allowance, but only
//    once it has succeeded (a failed generation never counts);
//  - edits of that same plan (Customize My Trip, Optimize My Route, Personalize) pass its token and
//    are always allowed;
//  - signed-in users have no limit.

const COOKIE = "ln_guest_plan"
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days

const secret = () => process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "dev-only-guest-plan-secret"
const sign = (token: string) => createHmac("sha256", secret()).update(`guest-plan:${token}`).digest("base64url")

/** The guest's plan token from a valid cookie, or null. */
export function readGuestToken(value: string | undefined): string | null {
  if (!value) return null
  const [token, sig] = value.split(".")
  if (!token || !sig) return null
  const want = Buffer.from(sign(token)), got = Buffer.from(sig)
  return want.length === got.length && timingSafeEqual(want, got) ? token : null
}

export const SIGN_IN_REQUIRED = "SIGN_IN_REQUIRED"

export type Allowance = { signedIn: true } | { signedIn: false; usedBy: string | null }

export async function getAllowance(): Promise<Allowance> {
  // Signed in to either the Tourist Account or the staff portal: no limit
  const [tourist, staff] = await Promise.all([getTouristSession(), auth()])
  if (tourist || staff?.user) return { signedIn: true }
  return { signedIn: false, usedBy: readGuestToken((await cookies()).get(COOKIE)?.value) }
}

/**
 * Whether this request may create (or keep editing) a plan. `editing` is the token of the plan
 * on screen; a guest who already used the free plan may only edit that one.
 */
export async function checkPlanAllowed(editing?: string | null): Promise<{ ok: true; allowance: Allowance } | { ok: false }> {
  const allowance = await getAllowance()
  if (allowance.signedIn || !allowance.usedBy || allowance.usedBy === editing) return { ok: true, allowance }
  return { ok: false }
}

/** Records a successfully created guest plan; returns its token (null for signed-in users). */
export async function claimGuestPlan(allowance: Allowance): Promise<string | null> {
  if (allowance.signedIn) return null
  if (allowance.usedBy) return allowance.usedBy // the same plan, edited
  const token = randomBytes(12).toString("base64url")
  ;(await cookies()).set(COOKIE, `${token}.${sign(token)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE })
  return token
}
