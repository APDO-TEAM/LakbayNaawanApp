"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { submissionKey } from "@/lib/db/save-once"
import { headers } from "next/headers"
import { createApplication } from "@/lib/services/establishment-applications.service"
import { uploadPrivateDocument, uploadImage } from "@/lib/services/storage.service"
import { establishmentApplicationSchema } from "@/lib/validations/establishment-application.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _uploadBusinessPermitAction(formData: FormData): Promise<ActionResult<{ key: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`permit-upload:${ip}`, RATE_LIMITS.QR_SUBMISSION)
  if (!rl.allowed) {
    return { success: false, error: "Too many uploads from your location. Please try again later." }
  }

  const file = formData.get("file")
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided." }
  }

  try {
    const { key } = await uploadPrivateDocument(file)
    return { success: true, data: { key } }
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : "Upload failed."
    logger.warn("Business permit upload failed", { error: err instanceof Error ? err.message || err.name : String(err) })
    return { success: false, error: `${message} Please check your connection and try again.` }
  }
}

async function _uploadApplicationPhotoAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  if (!rateLimit(`application-photo:${ip}`, RATE_LIMITS.APPLICATION_PHOTO).allowed) {
    return { success: false, error: "Too many uploads from your location. Please try again later." }
  }

  const file = formData.get("file")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }

  try {
    // uploadImage validates type (JPG/PNG/WebP) and size before storing.
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    logger.warn("Application photo upload failed", { error: err instanceof Error ? err.message : String(err) })
    return { success: false, error: err instanceof Error && err.message ? err.message : "Upload failed. Please try again." }
  }
}

async function _submitApplicationAction(
  formData: unknown,
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown
): Promise<ActionResult<{ id: string }>> {
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`application-submit:${ip}`, RATE_LIMITS.FEEDBACK_SUBMISSION)
  if (!rl.allowed) {
    return { success: false, error: "Too many submissions from your location. Please try again later." }
  }

  const parsed = establishmentApplicationSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const application = await createApplication(parsed.data, submissionKey(key))
  return { success: true, data: { id: application.id } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const uploadBusinessPermitAction = friendlyDbErrors(_uploadBusinessPermitAction)
export const uploadApplicationPhotoAction = friendlyDbErrors(_uploadApplicationPhotoAction)
export const submitApplicationAction = friendlyDbErrors(_submitApplicationAction)
