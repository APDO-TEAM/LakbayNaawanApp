"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createEvent, deleteEvent, setEventActive, updateEvent } from "@/lib/services/events.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { eventSchema } from "@/lib/validations/event.schema"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR } from "@/lib/utils/geo"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

// Events Management (#159): only the Tourism Office (Admin) creates, edits, publishes or removes events
function refresh(id?: string) {
  revalidatePath("/admin/events-ads")
  revalidatePath("/events")
  if (id) revalidatePath(`/events/${id}`)
}

function parse(formData: unknown) {
  const parsed = eventSchema.safeParse(formData)
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const
  const { lat, lng } = parsed.data
  if ((lat == null) !== (lng == null)) return { error: "Pick the event location on the map again." } as const
  if (lat != null && lng != null && !isWithinNaawan(lat, lng)) return { error: NAAWAN_BOUNDARY_ERROR } as const
  return { data: parsed.data } as const
}

async function _createEventAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const p = parse(formData)
  if ("error" in p) return { success: false, error: p.error! }
  const e = await createEvent(p.data)
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "Event", entityId: e.id, newValues: { title: p.data.title, category: p.data.category } })
  refresh(e.id)
  return { success: true, data: { id: e.id } }
}

async function _updateEventAction(id: string, formData: unknown): Promise<ActionResult> {
  const session = await requireAdmin()
  const p = parse(formData)
  if ("error" in p) return { success: false, error: p.error! }
  await updateEvent(id, p.data)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "Event", entityId: id, newValues: { title: p.data.title, isActive: p.data.isActive } })
  refresh(id)
  return { success: true, data: undefined }
}

async function _setEventActiveAction(id: string, isActive: boolean): Promise<ActionResult> {
  const session = await requireAdmin()
  await setEventActive(id, isActive)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "Event", entityId: id, newValues: { isActive } })
  refresh(id)
  return { success: true, data: undefined }
}

async function _deleteEventAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin()
  await deleteEvent(id)
  await writeAuditLog({ userId: session.user.id, action: "DELETE", entity: "Event", entityId: id })
  refresh(id)
  return { success: true, data: undefined }
}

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

export const createEventAction = friendlyDbErrors(_createEventAction)
export const updateEventAction = friendlyDbErrors(_updateEventAction)
export const setEventActiveAction = friendlyDbErrors(_setEventActiveAction)
export const deleteEventAction = friendlyDbErrors(_deleteEventAction)
export const uploadEventAdImageAction = friendlyDbErrors(_uploadEventAdImageAction)
