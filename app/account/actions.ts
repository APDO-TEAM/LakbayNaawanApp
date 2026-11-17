"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { requireTourist } from "@/lib/auth/require-tourist"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { changePassword } from "@/lib/services/account.service"
import { createTouristAccount, updateTouristProfile } from "@/lib/services/tourist-account.service"
import { createNotification, markAllRead } from "@/lib/services/notifications.service"
import { changePasswordSchema } from "@/lib/validations/account.schema"
import { touristProfileSchema, touristSignUpSchema } from "@/lib/validations/tourist-account.schema"
import { AuthError } from "next-auth"
import { getTouristSession, touristSignIn, touristSignOut } from "@/lib/auth/tourist-auth"
import { deletePlan, savePlan, setSavedPlace, type PlanSnapshot } from "@/lib/services/tourist-plans.service"
import { z } from "zod"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

async function _signUpTouristAction(formData: unknown): Promise<ActionResult> {
  const parsed = touristSignUpSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  if (!rateLimit(`tourist-signup:${ip}`, RATE_LIMITS.TOURIST_SIGNUP).allowed) {
    return { success: false, error: "Too many accounts created from your connection. Please try again later." }
  }
  const result = await createTouristAccount(parsed.data)
  if (!result.ok) return { success: false, error: result.error }
  await createNotification({
    userId: result.id,
    title: "Welcome to LakbayNaawan!",
    message: "Your Tourist Account is ready. Plan a trip, save places you like, and keep track of your visits to Naawan.",
    link: "/account",
  }).catch(() => {}) // a missing welcome note never blocks the account
  return { success: true, data: undefined }
}

async function _updateTouristProfileAction(formData: unknown): Promise<ActionResult> {
  const session = await requireTourist()
  const parsed = touristProfileSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  await updateTouristProfile(session.user.id, parsed.data)
  revalidatePath("/account", "layout")
  return { success: true, data: undefined }
}

async function _changeTouristPasswordAction(formData: unknown): Promise<ActionResult> {
  const session = await requireTourist()
  const parsed = changePasswordSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (!rateLimit(`account-change:${session.user.id}`, RATE_LIMITS.ACCOUNT_CHANGE).allowed) {
    return { success: false, error: "Too many attempts. Please wait 15 minutes and try again." }
  }
  const result = await changePassword(session.user.id, parsed.data.currentPassword, parsed.data.newPassword)
  if (!result.ok) return { success: false, error: result.error }
  return { success: true, data: undefined }
}

const savePlanSchema = z.object({
  id: z.string().max(40).optional(),
  name: z.string().trim().min(1, "Give your plan a name.").max(80, "Keep the name under 80 characters."),
  planStatus: z.enum(["DRAFT", "SAVED"]),
  snapshot: z.object({
    version: z.literal(1),
    mode: z.enum(["auto", "custom"]),
    theme: z.string().max(40),
    tripDetails: z.record(z.string(), z.unknown()),
    picks: z.array(z.object({ spotId: z.string().max(40), dayNumber: z.number().int().min(1).max(7) })).max(60),
    itinerary: z.object({ startDate: z.string(), numberOfDays: z.number().int().min(1).max(7), days: z.array(z.unknown()).max(7) }).passthrough(),
  }),
})

/** Save to My Plans from the planner (#177): signed-in tourists only; a plan is the tourist's own. */
async function _savePlanAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await getTouristSession()
  if (session?.user?.role !== "TOURIST") return { success: false, error: "Sign in to your Tourist Account to save plans." }
  if (JSON.stringify(input ?? null).length > 1_500_000) return { success: false, error: "This plan is too large to save." }
  const parsed = savePlanSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const id = await savePlan(session.user.id, { ...parsed.data, snapshot: parsed.data.snapshot as unknown as PlanSnapshot })
  revalidatePath("/account", "layout")
  return { success: true, data: { id } }
}

async function _deletePlanAction(id: string): Promise<ActionResult> {
  const session = await requireTourist()
  if (!(await deletePlan(session.user.id, String(id)))) return { success: false, error: "That plan no longer exists." }
  revalidatePath("/account", "layout")
  return { success: true, data: undefined }
}

/** Saved Places heart (#177). */
async function _setSavedPlaceAction(spotId: string, saved: boolean): Promise<ActionResult<{ saved: boolean }>> {
  const session = await getTouristSession()
  if (session?.user?.role !== "TOURIST") return { success: false, error: "Sign in to your Tourist Account to save places." }
  const now = await setSavedPlace(session.user.id, String(spotId), !!saved)
  revalidatePath("/account", "layout")
  return { success: true, data: { saved: now } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const signUpTouristAction = friendlyDbErrors(_signUpTouristAction)
export const updateTouristProfileAction = friendlyDbErrors(_updateTouristProfileAction)
export const changeTouristPasswordAction = friendlyDbErrors(_changeTouristPasswordAction)
export const savePlanAction = friendlyDbErrors(_savePlanAction)
export const deletePlanAction = friendlyDbErrors(_deletePlanAction)
export const setSavedPlaceAction = friendlyDbErrors(_setSavedPlaceAction)

async function _markTouristNotificationsReadAction(): Promise<ActionResult> {
  const session = await requireTourist()
  await markAllRead(session.user.id)
  revalidatePath("/account", "layout")
  return { success: true, data: undefined }
}
export const markTouristNotificationsReadAction = friendlyDbErrors(_markTouristNotificationsReadAction)

// Tourist sign-in and sign-out use the Tourist Account's own session, never the staff portal's (#193)
const signInSchema = z.object({ email: z.string().email(), password: z.string().min(1) })
export async function touristSignInAction(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = signInSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Enter your email and password." }
  try {
    await touristSignIn("credentials", { ...parsed.data, redirect: false })
    return { ok: true }
  } catch (err) {
    if (err instanceof AuthError) return { ok: false, error: "Invalid email or password. Admin and manager accounts sign in on the Admin Portal." }
    throw err
  }
}

export async function touristSignOutAction() {
  await touristSignOut({ redirect: false })
}
