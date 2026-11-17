"use server"

import { headers } from "next/headers"
import { z } from "zod"
import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { requestPasswordReset, resetPasswordWithCode } from "@/lib/services/password-reset.service"
import { newPassword } from "@/lib/validations/account.schema"

type Result = { success: true } | { success: false; error: string }

async function limited() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  return !rateLimit(`password-reset:${ip}`, RATE_LIMITS.PASSWORD_RESET).allowed
}

async function _requestResetCodeAction(input: unknown): Promise<Result> {
  const parsed = z.object({ email: z.string().trim().email("Enter a valid email address.") }).safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (await limited()) return { success: false, error: "Too many attempts. Please wait a few minutes and try again." }
  const r = await requestPasswordReset(parsed.data.email)
  return r.ok ? { success: true } : { success: false, error: r.error }
}

const resetSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
  newPassword,
  confirmPassword: z.string(),
}).refine((d) => d.newPassword === d.confirmPassword, { message: "New passwords don't match.", path: ["confirmPassword"] })

async function _resetPasswordAction(input: unknown): Promise<Result> {
  const parsed = resetSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (await limited()) return { success: false, error: "Too many attempts. Please wait a few minutes and try again." }
  const r = await resetPasswordWithCode(parsed.data.email, parsed.data.code, parsed.data.newPassword)
  return r.ok ? { success: true } : { success: false, error: r.error }
}

export const requestResetCodeAction = friendlyDbErrors(_requestResetCodeAction)
export const resetPasswordAction = friendlyDbErrors(_resetPasswordAction)
