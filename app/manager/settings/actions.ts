"use server"

import { requireManager } from "@/lib/auth/require-manager"
import { signOut } from "@/lib/auth/auth"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { writeAuditLog } from "@/lib/services/audit.service"
import { changePassword, requestEmailChange, confirmEmailChange } from "@/lib/services/account.service"
import {
  changePasswordSchema,
  requestEmailChangeSchema,
  confirmEmailChangeSchema,
} from "@/lib/validations/account.schema"
import type { EmailStatus } from "@/lib/services/email.service"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

const TOO_MANY = "Too many attempts. Please wait 15 minutes and try again."

export async function changePasswordAction(formData: unknown): Promise<ActionResult> {
  const session = await requireManager()
  const parsed = changePasswordSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (!rateLimit(`account-change:${session.user.id}`, RATE_LIMITS.ACCOUNT_CHANGE).allowed) {
    return { success: false, error: TOO_MANY }
  }

  const result = await changePassword(session.user.id, parsed.data.currentPassword, parsed.data.newPassword)
  if (!result.ok) return { success: false, error: result.error }

  // Never log the password itself.
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "User", entityId: session.user.id, newValues: { field: "password" } })
  return { success: true, data: undefined }
}

export async function requestEmailChangeAction(formData: unknown): Promise<ActionResult<{ emailStatus: EmailStatus }>> {
  const session = await requireManager()
  const parsed = requestEmailChangeSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (!rateLimit(`account-change:${session.user.id}`, RATE_LIMITS.ACCOUNT_CHANGE).allowed) {
    return { success: false, error: TOO_MANY }
  }

  const result = await requestEmailChange(session.user.id, parsed.data.currentPassword, parsed.data.newEmail)
  if (!result.ok) return { success: false, error: result.error }
  return { success: true, data: { emailStatus: result.emailStatus } }
}

export async function confirmEmailChangeAction(formData: unknown): Promise<ActionResult> {
  const session = await requireManager()
  const parsed = confirmEmailChangeSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (!rateLimit(`email-code:${session.user.id}`, RATE_LIMITS.EMAIL_CODE_ATTEMPT).allowed) {
    return { success: false, error: TOO_MANY }
  }

  const result = await confirmEmailChange(session.user.id, parsed.data.newEmail, parsed.data.code)
  if (!result.ok) return { success: false, error: result.error }

  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "User",
    entityId: session.user.id,
    oldValues: { email: result.oldEmail },
    newValues: { email: parsed.data.newEmail },
  })
  // The session token still carries the old email — sign in again with the new one.
  await signOut({ redirectTo: "/admin/login?emailChanged=1" })
  return { success: true, data: undefined }
}
