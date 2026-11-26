"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { submissionKey } from "@/lib/db/save-once"
import { headers } from "next/headers"
import { signCheckIn } from "@/lib/security/check-in-token"
import { revalidatePath } from "next/cache"
import { createVisitorLog, resolveCheckInPlace, visitTypesFor } from "@/lib/services/visitor-logs.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { visitorLogSchema, VISIT_TYPE_LABELS } from "@/lib/validations/visitor-log.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _submitVisitorLogAction(
  slug: string,
  formData: unknown,
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown
): Promise<ActionResult<{ id: string; checkIn: string }>> {
  // Rate limiting
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`scan:${ip}`, RATE_LIMITS.QR_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for QR scan", { ip, slug })
    return { success: false, error: "Too many check-ins from your location. Please wait a few minutes." }
  }

  if (!slug || typeof slug !== "string" || slug.length > 120) {
    return { success: false, error: "Invalid establishment." }
  }

  // The place comes from the QR's slug, never from ids sent by the browser
  const place = await resolveCheckInPlace(slug)
  if (!place) {
    return { success: false, error: "This establishment is not available." }
  }

  const parsed = visitorLogSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Spot only / accommodation only → that type; both → the visitor's choice (Revision Report v3 §10.2)
  const types = visitTypesFor(place)
  const visitType = types.length === 1 ? types[0] : parsed.data.visitType
  if (!visitType || !types.includes(visitType)) {
    return { success: false, error: "Choose Tourist Spot Visit, Accommodation Stay, or Both." }
  }

  const log = await createVisitorLog({
    ...parsed.data,
    spotId: place.spotId,
    accommodationId: place.accommodationId,
    visitType,
    source: "QR",
    submissionKey: submissionKey(key),
  })

  await notifyAdminsAndManager(place.managerIds, {
    title: "New Visitor Check-in",
    message: `${parsed.data.visitorName ?? "A visitor"} (group of ${parsed.data.groupSize}) checked in at ${place.name} — ${VISIT_TYPE_LABELS[visitType]}.`,
    type: "SUCCESS",
    link: `/manager/visitors?log=${log.id}`,
  }, { once: true }) // one notification per check-in, even when submitted twice (#155)

  revalidatePath(`/admin/visitors`)
  revalidatePath(`/manager/visitors`)
  // #325: the check-in's own pass to rate and review this place (spot and/or accommodation, as checked in)
  const checkIn = signCheckIn({
    log: log.id,
    spotId: visitType === "ACCOMMODATION" ? null : place.spotId,
    accommodationId: visitType === "TOURIST_SPOT" ? null : place.accommodationId,
  })
  return { success: true, data: { id: log.id, checkIn } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const submitVisitorLogAction = friendlyDbErrors(_submitVisitorLogAction)
