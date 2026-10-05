"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot, verifySpotOwnership } from "@/lib/auth/ownership"
import { createVisitorLog } from "@/lib/services/visitor-logs.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { prisma } from "@/lib/db/prisma"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createManualLogAction(
  spotId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const spot = await getManagerSpot(spotId)

  if (!spot) {
    return { success: false, error: "You do not manage this tourist spot." }
  }

  const parsed = visitorLogSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const log = await createVisitorLog({
    spotId: spot.id,
    ...parsed.data,
    source: "MANUAL",
    userId: session.user.id,
  })

  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "VisitorLog",
    entityId: log.id,
    newValues: { spotId: spot.id, source: "MANUAL" },
  })

  await notifyAdminsAndManager(null, {
    title: "Manual Visitor Log Added",
    message: `${parsed.data.visitorName ?? "A visitor"} (group of ${parsed.data.groupSize}) was manually logged at ${spot.name}.`,
    type: "INFO",
    link: `/admin/visitors`,
  })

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

export async function editVisitorLogAction(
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
    select: { spotId: true, groupSize: true },
  })
  if (!log) return { success: false, error: "Log not found." }

  const owned = await verifySpotOwnership(log.spotId)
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
    ...(diff !== 0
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
