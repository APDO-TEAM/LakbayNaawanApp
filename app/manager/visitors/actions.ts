"use server"

import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot } from "@/lib/auth/ownership"
import { createVisitorLog } from "@/lib/services/visitor-logs.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createManualLogAction(
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const spot = await getManagerSpot()

  if (!spot) {
    return { success: false, error: "No tourist spot assigned to your account." }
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
