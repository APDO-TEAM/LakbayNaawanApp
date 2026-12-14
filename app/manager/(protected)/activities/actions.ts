"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { verifySpotOwnership } from "@/lib/auth/ownership"
import { createThingToDo, getOfferingById, softDeleteThingToDo, updateThingToDo } from "@/lib/services/activity-offerings.service"
import { uploadImage } from "@/lib/services/storage.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { thingToDoSchema } from "@/lib/validations/activity-offering.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

const NOT_YOURS = "You do not manage this tourist spot."

function revalidate(spotSlug?: string) {
  revalidatePath("/manager/activities")
  revalidatePath("/admin/activities")
  if (spotSlug) revalidatePath(`/destinations/${spotSlug}`)
}

async function _uploadOfferingPhotoAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  await requireManager()
  const file = formData.get("image")
  if (!(file instanceof File)) return { success: false, error: "No file provided." }
  try {
    const { url } = await uploadImage(file)
    return { success: true, data: { url } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Upload failed." }
  }
}

// Things to Do (#246): the manager of the spot adds, edits and deletes; the Admin approves
async function _addThingToDoAction(spotId: string, formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  if (!(await verifySpotOwnership(spotId))) return { success: false, error: NOT_YOURS }
  const parsed = thingToDoSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const o = await createThingToDo(spotId, session.user.id, parsed.data)
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "ThingToDo", entityId: o.id, newValues: { name: parsed.data.name } })
  revalidate()
  return { success: true, data: { id: o.id } }
}

async function owned(id: string) {
  const o = await getOfferingById(id)
  return o && (await verifySpotOwnership(o.spotId)) ? o : null
}

async function _updateThingToDoAction(id: string, formData: unknown): Promise<ActionResult> {
  const session = await requireManager()
  const o = await owned(id)
  if (!o) return { success: false, error: NOT_YOURS }
  const parsed = thingToDoSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  await updateThingToDo(id, parsed.data)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "ThingToDo", entityId: id, newValues: { name: parsed.data.name, resubmitted: true } })
  revalidate(o.spot.slug)
  return { success: true, data: undefined }
}

async function _deleteThingToDoAction(id: string): Promise<ActionResult> {
  const session = await requireManager()
  const o = await owned(id)
  if (!o) return { success: false, error: NOT_YOURS }
  await softDeleteThingToDo(id)
  await writeAuditLog({ userId: session.user.id, action: "DELETE", entity: "ThingToDo", entityId: id, newValues: { softDelete: true } })
  revalidate(o.spot.slug)
  return { success: true, data: undefined }
}

export const uploadOfferingPhotoAction = friendlyDbErrors(_uploadOfferingPhotoAction)
export const addThingToDoAction = friendlyDbErrors(_addThingToDoAction)
export const updateThingToDoAction = friendlyDbErrors(_updateThingToDoAction)
export const deleteThingToDoAction = friendlyDbErrors(_deleteThingToDoAction)
