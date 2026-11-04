"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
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

async function _createActivityAdvertisementAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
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
  revalidatePath("/admin/events-ads")
  revalidatePath("/activities")
  return { success: true, data: { id: ad.id } }
}

async function _updateActivityAdvertisementAction(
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
  revalidatePath("/admin/events-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

async function _toggleActivityAdvertisementAction(id: string, isActive: boolean): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await updateActivityAdvertisement(id, { isActive })
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "ActivityAdvertisement",
    entityId: id,
    newValues: { isActive },
  })
  revalidatePath("/admin/events-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

/** Uploads an event poster to storage; the form keeps the returned URL (Revision Report v3 §12.2). */
async function _uploadEventAdImageAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  await requireAdmin()
  const file = formData.get("image")
  if (!(file instanceof File) || file.size === 0) return { success: false, error: "Choose an image to upload." }
  const { uploadImage } = await import("@/lib/services/storage.service")
  try {
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }
}

async function _deleteActivityAdvertisementAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteActivityAdvertisement(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "ActivityAdvertisement",
    entityId: id,
  })
  revalidatePath("/admin/events-ads")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createActivityAdvertisementAction = friendlyDbErrors(_createActivityAdvertisementAction)
export const updateActivityAdvertisementAction = friendlyDbErrors(_updateActivityAdvertisementAction)
export const toggleActivityAdvertisementAction = friendlyDbErrors(_toggleActivityAdvertisementAction)
export const uploadEventAdImageAction = friendlyDbErrors(_uploadEventAdImageAction)
export const deleteActivityAdvertisementAction = friendlyDbErrors(_deleteActivityAdvertisementAction)
