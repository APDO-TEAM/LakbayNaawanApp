"use server"

import { revalidatePath } from "next/cache"
import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { requireAdmin } from "@/lib/auth/require-admin"
import { writeAuditLog } from "@/lib/services/audit.service"
import { createSpotTravelGuide, updateSpotTravelGuide, deleteSpotTravelGuide, spotSlugForGuide } from "@/lib/services/spot-travel-guide.service"
import { spotTravelGuideSchema } from "@/lib/validations/spot-travel-guide.schema"
import { prisma } from "@/lib/db/prisma"
import { getRouteInfo } from "@/lib/services/route-info.service"
import { NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"

const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

async function refresh(id: string) {
  revalidatePath("/admin/travel-guides")
  const slug = await spotSlugForGuide(id)
  if (slug) revalidatePath(`/destinations/${slug}`)
}

// One guide per tourist spot (#163)
async function spotTaken(spotId: string, exceptId?: string) {
  const g = await prisma.spotTravelGuide.findUnique({ where: { spotId }, select: { id: true } })
  return !!g && g.id !== exceptId
}

async function _createSpotTravelGuideAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = spotTravelGuideSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (await spotTaken(parsed.data.spotId)) return { success: false, error: "This tourist spot already has a Travel Guide. Edit that one instead." }
  const g = await createSpotTravelGuide(parsed.data)
  await writeAuditLog({ userId: session.user.id, action: "CREATE", entity: "SpotTravelGuide", entityId: g.id, newValues: { spotId: parsed.data.spotId, steps: parsed.data.steps.length } })
  await refresh(g.id)
  return { success: true, data: { id: g.id } }
}

async function _updateSpotTravelGuideAction(id: string, formData: unknown): Promise<ActionResult> {
  const session = await requireAdmin()
  const parsed = spotTravelGuideSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  if (await spotTaken(parsed.data.spotId, id)) return { success: false, error: "This tourist spot already has a Travel Guide. Edit that one instead." }
  const before = await spotSlugForGuide(id)
  await updateSpotTravelGuide(id, parsed.data)
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "SpotTravelGuide", entityId: id, newValues: { spotId: parsed.data.spotId, steps: parsed.data.steps.length, isActive: parsed.data.isActive } })
  if (before) revalidatePath(`/destinations/${before}`)
  await refresh(id)
  return { success: true, data: undefined }
}

async function _deleteSpotTravelGuideAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin()
  const slug = await spotSlugForGuide(id)
  await deleteSpotTravelGuide(id)
  await writeAuditLog({ userId: session.user.id, action: "DELETE", entity: "SpotTravelGuide", entityId: id })
  revalidatePath("/admin/travel-guides")
  if (slug) revalidatePath(`/destinations/${slug}`)
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createSpotTravelGuideAction = friendlyDbErrors(_createSpotTravelGuideAction)
export const updateSpotTravelGuideAction = friendlyDbErrors(_updateSpotTravelGuideAction)
export const deleteSpotTravelGuideAction = friendlyDbErrors(_deleteSpotTravelGuideAction)

// The map route's distance and time from Naawan Bus Terminal to a spot, for the editor (#239)
export async function getRouteInfoAction(spotId: string): Promise<ActionResult<{ km: number; minutes: number }>> {
  await requireAdmin()
  const spot = await prisma.touristSpot.findUnique({ where: { id: spotId }, select: { lat: true, lng: true } })
  if (!spot) return { success: false, error: "Tourist spot not found" }
  const info = await getRouteInfo(TERMINAL, spot)
  return info ? { success: true, data: info } : { success: false, error: "Route Information Unavailable" }
}
