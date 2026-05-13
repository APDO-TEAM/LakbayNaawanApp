"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createActivity, updateActivity } from "@/lib/services/activities.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { activitySchema } from "@/lib/validations/activity.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createActivityAction(formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = activitySchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const activity = await createActivity(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Activity",
    entityId: activity.id,
    newValues: { name: activity.name },
  })
  revalidatePath("/admin/settings/activities")
  return { success: true, data: undefined }
}

export async function updateActivityAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = activitySchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateActivity(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Activity",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/settings/activities")
  return { success: true, data: undefined }
}
