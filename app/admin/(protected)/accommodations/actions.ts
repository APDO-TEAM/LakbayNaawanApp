"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createAccommodation,
  updateAccommodation,
  deleteAccommodation,
  assignAccommodationManager,
  addAccommodationImage,
  deleteAccommodationImage,
  setAccommodationCoverImage,
  createRoomType,
  updateRoomType,
  deleteRoomType,
} from "@/lib/services/accommodations.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage } from "@/lib/services/storage.service"
import { accommodationBaseSchema } from "@/lib/validations/accommodation.schema"
import { roomTypeSchema } from "@/lib/validations/accommodation.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createAccommodationAction(
  formData: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const session = await requireAdmin()
  const parsed = accommodationBaseSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const accommodation = await createAccommodation(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Accommodation",
    entityId: accommodation.id,
    newValues: { name: accommodation.name, slug: accommodation.slug },
  })
  revalidatePath("/admin/accommodations")
  revalidatePath("/accommodations")
  return { success: true, data: { id: accommodation.id, slug: accommodation.slug } }
}

export async function updateAccommodationAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = accommodationBaseSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateAccommodation(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Accommodation",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/accommodations")
  revalidatePath(`/admin/accommodations/${id}/edit`)
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

export async function deleteAccommodationAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteAccommodation(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "Accommodation",
    entityId: id,
  })
  revalidatePath("/admin/accommodations")
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

export async function assignAccommodationManagerAction(
  accommodationId: string,
  managerId: string | null
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await assignAccommodationManager(accommodationId, managerId)
  await writeAuditLog({
    userId: session.user.id,
    action: managerId ? "ASSIGN" : "UNASSIGN",
    entity: "Accommodation",
    entityId: accommodationId,
    newValues: { managerId },
  })
  revalidatePath("/admin/accommodations")
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: undefined }
}

export async function uploadAccommodationImageAction(
  accommodationId: string,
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

  const image = await addAccommodationImage({
    accommodationId,
    url: uploaded.url,
    alt: file.name,
    isCover: false,
  })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

export async function addAccommodationImageUrlAction(
  accommodationId: string,
  url: string
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdmin()
  const image = await addAccommodationImage({ accommodationId, url, alt: undefined, isCover: false })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

export async function deleteAccommodationImageAction(
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await deleteAccommodationImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/admin/accommodations")
  return { success: true, data: undefined }
}

export async function setAccommodationCoverImageAction(
  accommodationId: string,
  imageId: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await setAccommodationCoverImage(accommodationId, imageId)
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

export async function createRoomTypeAction(
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = roomTypeSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  const roomType = await createRoomType({ accommodationId, ...parsed.data })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "RoomType",
    entityId: roomType.id,
    newValues: { name: roomType.name, accommodationId },
  })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: { id: roomType.id } }
}

export async function updateRoomTypeAction(
  id: string,
  accommodationId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = roomTypeSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }
  await updateRoomType(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "RoomType",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: undefined }
}

export async function deleteRoomTypeAction(
  id: string,
  accommodationId: string
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteRoomType(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "RoomType",
    entityId: id,
  })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: undefined }
}
