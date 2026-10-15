"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createActivityListing,
  updateActivityListing,
  deleteActivityListing,
  addActivityImage,
  deleteActivityImage,
  setActivityCoverImage,
} from "@/lib/services/activities.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage } from "@/lib/services/storage.service"
import { activityListingSchema } from "@/lib/validations/activity.schema"
import { syncActivitySpots, updateOffering, deleteOffering } from "@/lib/services/activity-offerings.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createActivityListingAction(
  formData: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const session = await requireAdmin()
  const parsed = activityListingSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const activity = await createActivityListing(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Activity",
    entityId: activity.id,
    newValues: { name: activity.name, slug: activity.slug },
  })
  revalidatePath("/admin/activities")
  revalidatePath("/activities")
  return { success: true, data: { id: activity.id, slug: activity.slug } }
}

export async function updateActivityListingAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = activityListingSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateActivityListing(id, parsed.data)
  // Deactivating hides it from every spot (and itinerary matching) at once.
  if (parsed.data.isActive !== undefined) await syncActivitySpots(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Activity",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/activities")
  revalidatePath(`/admin/activities/${id}/edit`)
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

export async function deleteActivityListingAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteActivityListing(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "Activity",
    entityId: id,
  })
  revalidatePath("/admin/activities")
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

export async function uploadActivityImageAction(
  activityId: string,
  formData: FormData
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdmin()
  const file = formData.get("image")
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided." }
  }

  const { uploadImage } = await import("@/lib/services/storage.service")
  let uploaded: { url: string }
  try {
    uploaded = await uploadImage(file)
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }

  const image = await addActivityImage({ activityId, url: uploaded.url, alt: file.name })
  revalidatePath(`/admin/activities/${activityId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

export async function deleteActivityImageAction(
  activityId: string,
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await deleteActivityImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath(`/admin/activities/${activityId}/edit`)
  return { success: true, data: undefined }
}

export async function setActivityCoverImageAction(
  activityId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await setActivityCoverImage(activityId, imageUrl)
  revalidatePath(`/admin/activities/${activityId}/edit`)
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

/** Cover photo chosen while creating an activity (before it has an id). */
export async function uploadActivityCoverAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  await requireAdmin()
  const file = formData.get("image")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }
  const { uploadImage } = await import("@/lib/services/storage.service")
  try {
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }
}

/** Admin moderation of a place offering this activity: show/hide it. */
export async function setOfferingActiveAction(activityId: string, offeringId: string, isActive: boolean): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await updateOffering(offeringId, { isActive })
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "ActivityOffering", entityId: offeringId, newValues: { isActive } })
  revalidatePath(`/admin/activities/${activityId}/edit`)
  revalidatePath("/activities")
  return { success: true, data: undefined }
}

export async function removeOfferingAction(activityId: string, offeringId: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteOffering(offeringId)
  await writeAuditLog({ userId: session.user.id, action: "DELETE", entity: "ActivityOffering", entityId: offeringId })
  revalidatePath(`/admin/activities/${activityId}/edit`)
  revalidatePath("/activities")
  return { success: true, data: undefined }
}
