"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createEvent, deleteEvent, setEventActive, updateEvent } from "@/lib/services/events.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { prisma } from "@/lib/db/prisma"
import { eventSchema } from "@/lib/validations/event.schema"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR } from "@/lib/utils/geo"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

// Events Management (#159): only the Tourism Office (Admin) creates, edits, publishes or removes events
function refresh(id?: string) {
  revalidatePath("/admin/events-ads")
  revalidatePath("/events")
  if (id) revalidatePath(`/events/${id}`)
}

/** A schedule date (YYYY-MM-DD) in Naawan */
const manilaDay = (v: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(v))
const PAST = { eventStartAt: "The event can't start before today. Choose today or a later date.", eventEndAt: "The event can't end before today. Choose today or a later date.", startAt: "Publication can't start before today. Choose today or a later date.", endAt: "Publication can't end before today. Choose today or a later date." } as const

/**
 * #384: event and publication dates can't be in the past. When editing, a date that is left as it was
 * stays valid (historical events are not modified); a date that is changed must be today or later.
 */
function pastDateError(d: Record<keyof typeof PAST, string>, existing?: Record<keyof typeof PAST, Date | null> | null) {
  const today = manilaDay(new Date())
  for (const k of Object.keys(PAST) as (keyof typeof PAST)[]) {
    const day = manilaDay(d[k])
    const was = existing?.[k] ? manilaDay(existing[k]!) : null
    if (day < today && day !== was) return PAST[k]
  }
  return null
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
  const past = pastDateError(p.data)
  if (past) return { success: false, error: past }
  const e = await createEvent(p.data)
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "Event", entityId: e.id, newValues: { title: p.data.title, category: p.data.category } })
  refresh(e.id)
  return { success: true, data: { id: e.id } }
}

async function _updateEventAction(id: string, formData: unknown): Promise<ActionResult> {
  const session = await requireAdmin()
  const p = parse(formData)
  if ("error" in p) return { success: false, error: p.error! }
  const existing = await prisma.activityAdvertisement.findUnique({ where: { id }, select: { eventStartAt: true, eventEndAt: true, startAt: true, endAt: true } })
  const past = pastDateError(p.data, existing)
  if (past) return { success: false, error: past }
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
