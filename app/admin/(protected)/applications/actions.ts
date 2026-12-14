"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import type { EmailStatus } from "@/lib/services/email.service"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  approveApplication,
  rejectApplication,
  retryManagerCredentialsEmail,
  markUnderReview,
} from "@/lib/services/establishment-applications.service"
import { getSignedDocumentUrl } from "@/lib/services/storage.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { rejectApplicationSchema } from "@/lib/validations/establishment-application.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _markUnderReviewAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await markUnderReview(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "EstablishmentApplication",
    entityId: id,
    newValues: { status: "UNDER_REVIEW" },
  })
  revalidatePath("/admin/applications")
  revalidatePath(`/admin/applications/${id}`)
  return { success: true, data: undefined }
}

async function _approveApplicationAction(
  id: string
): Promise<ActionResult<{ entityId: string; managerCredentials: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" } | null; linkedExistingManager: boolean }>> {
  const session = await requireAdmin()
  try {
    const result = await approveApplication(id, session.user.id)
    await writeAuditLog({
      userId: session.user.id,
      action: "PUBLISH",
      entity: "EstablishmentApplication",
      entityId: id,
      newValues: { status: "APPROVED", entityId: result.entityId, linkedExistingManager: result.linkedExistingManager },
    })
    revalidatePath("/admin/applications")
    revalidatePath(`/admin/applications/${id}`)
    revalidatePath("/admin/destinations")
    revalidatePath("/admin/dining")
    revalidatePath("/admin/accommodations")
    return { success: true, data: result }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to approve application." }
  }
}

async function _rejectApplicationAction(id: string, formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = rejectApplicationSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  try {
    await rejectApplication(id, session.user.id, parsed.data.reason)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "EstablishmentApplication",
      entityId: id,
      newValues: { status: "REJECTED", reason: parsed.data.reason },
    })
    revalidatePath("/admin/applications")
    revalidatePath(`/admin/applications/${id}`)
    return { success: true, data: undefined }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to reject application." }
  }
}

async function _retryCredentialsEmailAction(id: string): Promise<ActionResult<{ sent: boolean; error?: string; delivery?: "accepted" | "delivered" }>> {
  const session = await requireAdmin()
  try {
    const result = await retryManagerCredentialsEmail(id)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "EstablishmentApplication",
      entityId: id,
      newValues: { retriedCredentialsEmail: true, sent: result.sent },
    })
    revalidatePath(`/admin/applications/${id}`)
    return { success: true, data: { sent: result.sent, error: result.error, delivery: result.delivery } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to resend credentials." }
  }
}

async function _getPermitViewUrlAction(key: string): Promise<ActionResult<{ url: string }>> {
  await requireAdmin()
  try {
    const url = await getSignedDocumentUrl(key)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to generate document link." }
  }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const markUnderReviewAction = friendlyDbErrors(_markUnderReviewAction)
export const approveApplicationAction = friendlyDbErrors(_approveApplicationAction)
export const rejectApplicationAction = friendlyDbErrors(_rejectApplicationAction)
export const retryCredentialsEmailAction = friendlyDbErrors(_retryCredentialsEmailAction)
export const getPermitViewUrlAction = friendlyDbErrors(_getPermitViewUrlAction)
