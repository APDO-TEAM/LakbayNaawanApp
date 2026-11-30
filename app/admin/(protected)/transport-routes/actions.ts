"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createTransportRoute,
  saveTransportRoutes,
  updateTransportRoute,
  setTransportRouteActive,
  deleteTransportRoute,
  saveTransportRouteBatch,
  updateRouteFares,
  saveMissingFares,
  setRouteGroupActive,
} from "@/lib/services/transport-route.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { missingFaresSchema, routeFaresSchema, transportRouteBatchSchema, transportRouteMultiSchema, transportRouteSchema } from "@/lib/validations/transport-route.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createTransportRouteAction(
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = transportRouteSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const route = await createTransportRoute(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TransportRoute",
    entityId: route.id,
    newValues: { fromSpotId: route.fromSpotId, toSpotId: route.toSpotId, fare: route.fare },
  })
  revalidatePath("/admin/transport-routes")
  return { success: true, data: { id: route.id } }
}

async function _updateTransportRouteAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = transportRouteSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  await updateTransportRoute(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TransportRoute",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/transport-routes")
  return { success: true, data: undefined }
}

async function _setTransportRouteActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await setTransportRouteActive(id, isActive)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TransportRoute",
    entityId: id,
    newValues: { isActive },
  })
  revalidatePath("/admin/transport-routes")
  return { success: true, data: undefined }
}

async function _deleteTransportRouteAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteTransportRoute(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "TransportRoute",
    entityId: id,
  })
  revalidatePath("/admin/transport-routes")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createTransportRouteAction = friendlyDbErrors(_createTransportRouteAction)
export const updateTransportRouteAction = friendlyDbErrors(_updateTransportRouteAction)
export const setTransportRouteActiveAction = friendlyDbErrors(_setTransportRouteActiveAction)
export const deleteTransportRouteAction = friendlyDbErrors(_deleteTransportRouteAction)

// Add / Edit with several destinations and ride types sharing one fare (#240)
async function _saveTransportRoutesAction(formData: unknown, keepId?: string): Promise<ActionResult<{ created: number; updated: number; skipped: number; duplicates: { to: string; type: string; deactivated: boolean }[] }>> {
  const session = await requireAdmin()
  const parsed = transportRouteBatchSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const r = await saveTransportRoutes(parsed.data, keepId ? { id: keepId } : undefined)
  // #332: duplicates (same origin, destination and transport type, either direction) are never saved again
  if (r.created + r.updated === 0) {
    const anyDeactivated = r.duplicates.some((d) => d.deactivated)
    return { success: false, error: `This transportation fare route already exists.${anyDeactivated ? " It is deactivated — reactivate it in the Deactivated Routes tab." : " To change its fare, use Edit."}` }
  }
  await writeAuditLog({ userId: session.user.id, action: keepId ? "UPDATE" : "CREATE", entity: "TransportRoute", entityId: keepId ?? parsed.data.fromSpotId, newValues: { ...parsed.data, ...r } })
  revalidatePath("/admin/transport-routes")
  revalidatePath("/admin/travel-guides")
  return { success: true, data: r }
}
export const saveTransportRoutesAction = friendlyDbErrors(_saveTransportRoutesAction)

// ─── #380 ────────────────────────────────────────────────────────────────────
type Dup = { from: string; to: string; type: string }
async function _saveTransportRouteBatchAction(formData: unknown): Promise<ActionResult<{ created: number; duplicates: (Dup & { deactivated: boolean })[] }>> {
  const session = await requireAdmin()
  const parsed = transportRouteMultiSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const r = await saveTransportRouteBatch(parsed.data)
  if (r.created + r.updated === 0) return { success: false, error: "These transportation fare routes already exist. Use Edit to change a fare, or reactivate a deactivated route." }
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "TransportRoute", entityId: parsed.data.fromSpotIds[0], newValues: { ...parsed.data, created: r.created } })
  revalidatePath("/admin/transport-routes"); revalidatePath("/admin/travel-guides")
  return { success: true, data: { created: r.created, duplicates: r.duplicates } }
}
/** Edit a grouped route: each ride type's own fare, direction and status (#405) */
async function _saveRouteFaresAction(formData: unknown): Promise<ActionResult<{ changed: number; duplicates: string[] }>> {
  const session = await requireAdmin()
  const parsed = routeFaresSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const r = await updateRouteFares(parsed.data)
  for (const c of r.changed) {
    await writeAuditLog({ userId: session.user.id, action: c.before ? "UPDATE" : "CREATE", entity: "TransportRoute", entityId: c.id, oldValues: c.before ? { ...c.before } : undefined, newValues: { transportType: c.transportType, ...c.after } })
  }
  revalidatePath("/admin/transport-routes"); revalidatePath("/admin/travel-guides")
  return { success: true, data: { changed: r.changed.length, duplicates: r.duplicates } }
}
async function _saveMissingFaresAction(formData: unknown): Promise<ActionResult<{ created: number; duplicates: Dup[] }>> {
  const session = await requireAdmin()
  const parsed = missingFaresSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const r = await saveMissingFares(parsed.data)
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "TransportRoute", entityId: parsed.data[0].fromSpotId, newValues: { routes: parsed.data.length, created: r.created } })
  revalidatePath("/admin/transport-routes"); revalidatePath("/admin/travel-guides")
  return { success: true, data: r }
}
async function _setRouteGroupActiveAction(ids: string[], isActive: boolean): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  if (!Array.isArray(ids) || !ids.length || ids.length > 20) return { success: false, error: "Route not found" }
  await setRouteGroupActive(ids, isActive)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "TransportRoute", entityId: ids[0], newValues: { ids, isActive } })
  revalidatePath("/admin/transport-routes")
  return { success: true, data: undefined }
}
export const saveTransportRouteBatchAction = friendlyDbErrors(_saveTransportRouteBatchAction)
export const saveRouteFaresAction = friendlyDbErrors(_saveRouteFaresAction)
export const saveMissingFaresAction = friendlyDbErrors(_saveMissingFaresAction)
export const setRouteGroupActiveAction = friendlyDbErrors(_setRouteGroupActiveAction)
