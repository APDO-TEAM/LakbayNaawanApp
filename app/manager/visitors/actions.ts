"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { submissionKey } from "@/lib/db/save-once"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
import { createVisitorLog, getManagerCheckInPlaces } from "@/lib/services/visitor-logs.service"
import { writeAuditLog, writeAuditLogOnce } from "@/lib/services/audit.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { visitorLogSchema, VISIT_TYPE_LABELS } from "@/lib/validations/visitor-log.schema"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createManualLogAction(
  placeKey: string,
  formData: unknown,
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const managerId = session.user.role === "ADMIN" ? null : session.user.id
  const place = (await getManagerCheckInPlaces(managerId)).find((p) => p.key === placeKey)

  if (!place) {
    return { success: false, error: "You do not manage this establishment." }
  }

  const parsed = visitorLogSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Same Visit Type logic as the QR check-in (Revision Report v3 §10.4)
  const visitType = place.visitTypes.length === 1 ? place.visitTypes[0] : parsed.data.visitType
  if (!visitType || !place.visitTypes.includes(visitType)) {
    return { success: false, error: "Choose Tourist Spot Visit, Accommodation Stay, or Both." }
  }

  const log = await createVisitorLog({
    ...parsed.data,
    spotId: place.spotId,
    accommodationId: place.accommodationId,
    visitType,
    source: "MANUAL",
    userId: session.user.id,
    submissionKey: submissionKey(key),
  })

  // One audit entry and one notification per log, even when submitted twice (#155)
  await writeAuditLogOnce({
    userId: session.user.id,
    action: "CREATE",
    entity: "VisitorLog",
    entityId: log.id,
    newValues: { spotId: log.spotId, accommodationId: log.accommodationId, visitType, source: "MANUAL" },
  })

  await notifyAdminsAndManager(null, {
    title: "Manual Visitor Log Added",
    message: `${parsed.data.visitorName ?? "A visitor"} (group of ${parsed.data.groupSize}) was manually logged at ${place.name} — ${VISIT_TYPE_LABELS[visitType]}.`,
    type: "INFO",
    link: `/admin/visitors?log=${log.id}`,
  }, { once: true })

  revalidatePath("/manager/visitors")
  return { success: true, data: { id: log.id } }
}

const editLogSchema = z
  .object({
    visitorName: z.string().min(2, "Name must be at least 2 characters").max(120),
    groupSize: z.number().int().min(1).max(500),
    maleCount: z.number().int().min(0).max(500),
    femaleCount: z.number().int().min(0).max(500),
    residence: z.string().max(120).optional(),
    province: z.string().max(100).optional(),
    visitPurpose: z.string().max(200).optional(),
    notes: z.string().max(500).optional(),
  })
  .refine((d) => d.maleCount + d.femaleCount <= d.groupSize, {
    message: "Male + female cannot exceed group size",
    path: ["femaleCount"],
  })

async function _editVisitorLogAction(
  logId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireManager()

  const parsed = editLogSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const log = await prisma.visitorLog.findUnique({
    where: { id: logId },
    select: { spotId: true, accommodationId: true, groupSize: true },
  })
  if (!log) return { success: false, error: "Log not found." }

  const owned = log.spotId
    ? await verifySpotOwnership(log.spotId)
    : session.user.role === "ADMIN" || !!(await prisma.accommodation.findFirst({ where: { id: log.accommodationId ?? "", managerId: session.user.id }, select: { id: true } }))
  if (!owned) return { success: false, error: "Unauthorized." }

  const diff = parsed.data.groupSize - log.groupSize

  await prisma.$transaction([
    prisma.visitorLog.update({
      where: { id: logId },
      data: {
        visitorName: parsed.data.visitorName,
        groupSize: parsed.data.groupSize,
        maleCount: parsed.data.maleCount,
        femaleCount: parsed.data.femaleCount,
        residence: parsed.data.residence,
        province: parsed.data.province,
        visitPurpose: parsed.data.visitPurpose,
        notes: parsed.data.notes,
      },
    }),
    ...(diff !== 0 && log.spotId
      ? [prisma.touristSpot.update({ where: { id: log.spotId }, data: { visitCount: { increment: diff } } })]
      : []),
  ])

  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "VisitorLog",
    entityId: logId,
    oldValues: { groupSize: log.groupSize },
    newValues: parsed.data,
  })

  revalidatePath("/manager/visitors")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createManualLogAction = friendlyDbErrors(_createManualLogAction)
export const editVisitorLogAction = friendlyDbErrors(_editVisitorLogAction)
