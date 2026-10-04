"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createDining,
  updateDining,
  toggleDiningAvailability,
  deleteDining,
  addDiningImage,
  deleteDiningImage,
  setDiningCoverImage,
} from "@/lib/services/dining.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { deleteImage } from "@/lib/services/storage.service"
import { diningSchema, diningBaseSchema } from "@/lib/validations/dining.schema"
import type { DiningAvailability } from "@prisma/client"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createDiningAction(
  formData: unknown
): Promise<ActionResult<{ id: string; slug: string }>> {
  const session = await requireAdmin()
  const parsed = diningSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const dining = await createDining(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "DiningEstablishment",
    entityId: dining.id,
    newValues: { name: dining.name, slug: dining.slug },
  })
  revalidatePath("/admin/dining")
  return { success: true, data: { id: dining.id, slug: dining.slug } }
}

export async function updateDiningAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = diningBaseSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateDining(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningEstablishment",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/dining")
  revalidatePath(`/admin/dining/${id}/edit`)
  return { success: true, data: undefined }
}

export async function toggleDiningAvailabilityAction(
  id: string,
  availability: DiningAvailability
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await toggleDiningAvailability(id, availability)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningEstablishment",
    entityId: id,
    newValues: { availability },
  })
  revalidatePath("/admin/dining")
  return { success: true, data: undefined }
}

export async function deleteDiningAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteDining(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "DiningEstablishment",
    entityId: id,
  })
  revalidatePath("/admin/dining")
  return { success: true, data: undefined }
}

export async function uploadDiningImageAction(
  diningId: string,
  formData: FormData,
  imageType: "GENERAL" | "MENU" = "GENERAL"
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

  const image = await addDiningImage({
    diningId,
    url: uploaded.url,
    alt: file.name,
    isCover: false,
    imageType,
  })
  revalidatePath(`/admin/dining/${diningId}/edit`)
  revalidatePath(`/dining`)
  return { success: true, data: { id: image.id, url: image.url } }
}

export async function addDiningImageUrlAction(
  diningId: string,
  url: string,
  imageType: "GENERAL" | "MENU" = "GENERAL"
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdmin()
  const image = await addDiningImage({ diningId, url, alt: undefined, isCover: false, imageType })
  revalidatePath(`/admin/dining/${diningId}/edit`)
  revalidatePath(`/dining`)
  return { success: true, data: { id: image.id, url: image.url } }
}

export async function deleteDiningImageAction(
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await deleteDiningImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/admin/dining")
  return { success: true, data: undefined }
}

export async function setDiningCoverImageAction(
  diningId: string,
  imageId: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await setDiningCoverImage(diningId, imageId)
  revalidatePath(`/admin/dining/${diningId}/edit`)
  return { success: true, data: undefined }
}
