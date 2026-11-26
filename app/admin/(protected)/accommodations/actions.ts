"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { hash } from "bcryptjs"
import { requireAdmin } from "@/lib/auth/require-admin"
import { prisma } from "@/lib/db/prisma"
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
import { generateTempPassword } from "@/lib/utils/password"
import { sendManagerCredentialsEmail, type EmailStatus } from "@/lib/services/email.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createAccommodationAction(
  formData: unknown
): Promise<ActionResult<{
  id: string
  slug: string
  managerCredentials?: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" }
}>> {
  const session = await requireAdmin()
  const parsed = accommodationBaseSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const {
    newManagerName,
    newManagerEmail,
    newManagerPhone,
    sendManagerCredentials,
    managerId: assignedManagerId,
    ...accommodationData
  } = parsed.data

  let managerId = assignedManagerId ?? null
  let newManagerCredentials: { email: string; tempPassword: string } | null = null

  if (newManagerEmail) {
    const existing = await prisma.user.findUnique({ where: { email: newManagerEmail } })
    if (existing) {
      return { success: false, error: `A user with email ${newManagerEmail} already exists.` }
    }

    const tempPassword = generateTempPassword()
    const manager = await prisma.user.create({
      data: {
        name: newManagerName || newManagerEmail,
        email: newManagerEmail,
        phone: newManagerPhone || undefined,
        password: await hash(tempPassword, 12),
        mustChangePassword: true, // #326
        role: "MANAGER",
        status: "ACTIVE",
      },
    })
    managerId = manager.id
    newManagerCredentials = { email: newManagerEmail, tempPassword }
  }

  const accommodation = await createAccommodation({ ...accommodationData, managerId })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Accommodation",
    entityId: accommodation.id,
    newValues: { name: accommodation.name, slug: accommodation.slug, managerId },
  })

  let emailStatus: EmailStatus = "not-requested"
  let emailError: string | undefined
  let emailDelivery: "accepted" | "delivered" | undefined
  if (newManagerCredentials && sendManagerCredentials) {
    const result = await sendManagerCredentialsEmail({
      to: newManagerCredentials.email,
      name: newManagerName || newManagerCredentials.email,
      tempPassword: newManagerCredentials.tempPassword,
      spotName: accommodation.name,
      establishmentType: "ACCOMMODATION",
      address: accommodationData.address,
    })
    emailStatus = result.status
    emailError = result.error
    emailDelivery = result.delivery
  }
  const emailSent = emailStatus === "sent"

  revalidatePath("/admin/accommodations")
  revalidatePath("/accommodations")
  return {
    success: true,
    data: {
      id: accommodation.id,
      slug: accommodation.slug,
      managerCredentials: newManagerCredentials
        ? { ...newManagerCredentials, emailSent, emailStatus, emailError, emailDelivery }
        : undefined,
    },
  }
}

async function _updateAccommodationAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = accommodationBaseSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Strip the create-only "new manager account" fields — editing an existing
  // accommodation never creates a manager (it only reassigns via managerId),
  // and Accommodation has no columns for these.
  const {
    newManagerName: _newManagerName,
    newManagerEmail: _newManagerEmail,
    newManagerPhone: _newManagerPhone,
    sendManagerCredentials: _sendManagerCredentials,
    ...accommodationData
  } = parsed.data

  await updateAccommodation(id, accommodationData)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Accommodation",
    entityId: id,
    newValues: accommodationData as Record<string, unknown>,
  })
  revalidatePath("/admin/accommodations")
  revalidatePath(`/admin/accommodations/${id}/edit`)
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

async function _deleteAccommodationAction(id: string): Promise<ActionResult<void>> {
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

async function _assignAccommodationManagerAction(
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

async function _uploadAccommodationImageAction(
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

async function _addAccommodationImageUrlAction(
  accommodationId: string,
  url: string
): Promise<ActionResult<{ id: string; url: string }>> {
  await requireAdmin()
  const image = await addAccommodationImage({ accommodationId, url, alt: undefined, isCover: false })
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  return { success: true, data: { id: image.id, url: image.url } }
}

async function _deleteAccommodationImageAction(
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await deleteAccommodationImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/admin/accommodations")
  return { success: true, data: undefined }
}

async function _setAccommodationCoverImageAction(
  accommodationId: string,
  imageId: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await setAccommodationCoverImage(accommodationId, imageId)
  revalidatePath(`/admin/accommodations/${accommodationId}/edit`)
  revalidatePath("/accommodations")
  return { success: true, data: undefined }
}

async function _createRoomTypeAction(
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

async function _updateRoomTypeAction(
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

async function _deleteRoomTypeAction(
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

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createAccommodationAction = friendlyDbErrors(_createAccommodationAction)
export const updateAccommodationAction = friendlyDbErrors(_updateAccommodationAction)
export const deleteAccommodationAction = friendlyDbErrors(_deleteAccommodationAction)
export const assignAccommodationManagerAction = friendlyDbErrors(_assignAccommodationManagerAction)
export const uploadAccommodationImageAction = friendlyDbErrors(_uploadAccommodationImageAction)
export const addAccommodationImageUrlAction = friendlyDbErrors(_addAccommodationImageUrlAction)
export const deleteAccommodationImageAction = friendlyDbErrors(_deleteAccommodationImageAction)
export const setAccommodationCoverImageAction = friendlyDbErrors(_setAccommodationCoverImageAction)
export const createRoomTypeAction = friendlyDbErrors(_createRoomTypeAction)
export const updateRoomTypeAction = friendlyDbErrors(_updateRoomTypeAction)
export const deleteRoomTypeAction = friendlyDbErrors(_deleteRoomTypeAction)
