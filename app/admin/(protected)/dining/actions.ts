"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { hash } from "bcryptjs"
import { requireAdmin } from "@/lib/auth/require-admin"
import { prisma } from "@/lib/db/prisma"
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
import { generateTempPassword } from "@/lib/utils/password"
import { sendManagerCredentialsEmail, type EmailStatus } from "@/lib/services/email.service"
import type { DiningAvailability } from "@prisma/client"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createDiningAction(
  formData: unknown
): Promise<ActionResult<{
  id: string
  slug: string
  managerCredentials?: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" }
}>> {
  const session = await requireAdmin()
  const parsed = diningSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const {
    newManagerName,
    newManagerEmail,
    newManagerPhone,
    sendManagerCredentials,
    managerId: assignedManagerId,
    ...diningData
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

  const dining = await createDining({ ...diningData, managerId })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "DiningEstablishment",
    entityId: dining.id,
    newValues: { name: dining.name, slug: dining.slug, managerId },
  })

  let emailStatus: EmailStatus = "not-requested"
  let emailError: string | undefined
  let emailDelivery: "accepted" | "delivered" | undefined
  if (newManagerCredentials && sendManagerCredentials) {
    const result = await sendManagerCredentialsEmail({
      to: newManagerCredentials.email,
      name: newManagerName || newManagerCredentials.email,
      tempPassword: newManagerCredentials.tempPassword,
      spotName: dining.name,
      establishmentType: "DINING",
      address: diningData.address,
    })
    emailStatus = result.status
    emailError = result.error
    emailDelivery = result.delivery
  }
  const emailSent = emailStatus === "sent"

  revalidatePath("/admin/dining")
  revalidatePath("/dining")
  return {
    success: true,
    data: {
      id: dining.id,
      slug: dining.slug,
      managerCredentials: newManagerCredentials
        ? { ...newManagerCredentials, emailSent, emailStatus, emailError, emailDelivery }
        : undefined,
    },
  }
}

async function _updateDiningAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = diningBaseSchema.partial().safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Strip the create-only "new manager account" fields — editing an existing
  // dining establishment never creates a manager, and DiningEstablishment has
  // no columns for these.
  const {
    newManagerName: _newManagerName,
    newManagerEmail: _newManagerEmail,
    newManagerPhone: _newManagerPhone,
    sendManagerCredentials: _sendManagerCredentials,
    ...diningData
  } = parsed.data

  await updateDining(id, diningData)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningEstablishment",
    entityId: id,
    newValues: diningData as Record<string, unknown>,
  })
  revalidatePath("/admin/dining")
  revalidatePath(`/admin/dining/${id}/edit`)
  return { success: true, data: undefined }
}

async function _toggleDiningAvailabilityAction(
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

async function _deleteDiningAction(id: string): Promise<ActionResult<void>> {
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

async function _uploadDiningImageAction(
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

async function _addDiningImageUrlAction(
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

async function _deleteDiningImageAction(
  imageId: string,
  imageUrl: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await deleteDiningImage(imageId)
  await deleteImage(imageUrl)
  revalidatePath("/admin/dining")
  return { success: true, data: undefined }
}

async function _setDiningCoverImageAction(
  diningId: string,
  imageId: string
): Promise<ActionResult<void>> {
  await requireAdmin()
  await setDiningCoverImage(diningId, imageId)
  revalidatePath(`/admin/dining/${diningId}/edit`)
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createDiningAction = friendlyDbErrors(_createDiningAction)
export const updateDiningAction = friendlyDbErrors(_updateDiningAction)
export const toggleDiningAvailabilityAction = friendlyDbErrors(_toggleDiningAvailabilityAction)
export const deleteDiningAction = friendlyDbErrors(_deleteDiningAction)
export const uploadDiningImageAction = friendlyDbErrors(_uploadDiningImageAction)
export const addDiningImageUrlAction = friendlyDbErrors(_addDiningImageUrlAction)
export const deleteDiningImageAction = friendlyDbErrors(_deleteDiningImageAction)
export const setDiningCoverImageAction = friendlyDbErrors(_setDiningCoverImageAction)
