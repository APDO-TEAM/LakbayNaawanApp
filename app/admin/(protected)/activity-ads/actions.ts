"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createActivityAdvertisement,
  updateActivityAdvertisement,
  deleteActivityAdvertisement,
} from "@/lib/services/activities.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import {
  activityAdvertisementSchema,
  activityAdvertisementBaseSchema,
} from "@/lib/validations/activity-advertisement.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createActivityAdvertisementAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = activityAdvertisementSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const ad = await createActivityAdvertisement({
    ...parsed.data,
    startAt: new Date(parsed.data.startAt),
    endAt: new Date(parsed.data.endAt),
  })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "ActivityAdvertisement",
    entityId: ad.id,
    newValues: { title: ad.title, activityId: ad.activityId },
  })
  revalidatePath("/admin/activity-ads")
  revalidatePath("/activities")
  return { success: true, data: { id: ad.id } }
}

export async function updateActivityAdvertisementAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = activityAdvertisementBaseSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const { startAt, endAt, ...rest } = parsed.data
  await updateActivityAdvertisement(id, {
    ...rest,
    ...(startAt !== undefined && { startAt: new Date(startAt) }),
    ...(endAt !== undefined && { endAt: new Date(endAt) }),
  })
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "ActivityAdvertisement",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/activity-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

export async function toggleActivityAdvertisementAction(id: string, isActive: boolean): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await updateActivityAdvertisement(id, { isActive })
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "ActivityAdvertisement",
    entityId: id,
    newValues: { isActive },
  })
  revalidatePath("/admin/activity-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

export async function deleteActivityAdvertisementAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteActivityAdvertisement(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "ActivityAdvertisement",
    entityId: id,
  })
  revalidatePath("/admin/activity-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}
