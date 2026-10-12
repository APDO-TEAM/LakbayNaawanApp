"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createTravelGuide,
  updateTravelGuide,
  deleteTravelGuide,
  createTravelGuideStep,
  updateTravelGuideStep,
  deleteTravelGuideStep,
  reorderTravelGuideSteps,
} from "@/lib/services/travel-guides.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { travelGuideSchema, travelGuideStepSchema } from "@/lib/validations/travel-guide.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createTravelGuideAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = travelGuideSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const guide = await createTravelGuide(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TravelGuide",
    entityId: guide.id,
    newValues: { originCity: guide.originCity },
  })
  revalidatePath("/admin/travel-guides")
  revalidatePath("/travel-guide")
  return { success: true, data: { id: guide.id } }
}

export async function updateTravelGuideAction(id: string, formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = travelGuideSchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateTravelGuide(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TravelGuide",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/travel-guides")
  revalidatePath(`/admin/travel-guides/${id}/edit`)
  revalidatePath("/travel-guide")
  return { success: true, data: undefined }
}

export async function deleteTravelGuideAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteTravelGuide(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "TravelGuide",
    entityId: id,
  })
  revalidatePath("/admin/travel-guides")
  revalidatePath("/travel-guide")
  return { success: true, data: undefined }
}

export async function createTravelGuideStepAction(
  travelGuideId: string,
  order: number,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = travelGuideStepSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const step = await createTravelGuideStep({ travelGuideId, order, ...parsed.data })
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TravelGuideStep",
    entityId: step.id,
    newValues: { title: step.title, travelGuideId },
  })
  revalidatePath(`/admin/travel-guides/${travelGuideId}/edit`)
  revalidatePath("/travel-guide")
  return { success: true, data: { id: step.id } }
}

export async function updateTravelGuideStepAction(
  id: string,
  travelGuideId: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = travelGuideStepSchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateTravelGuideStep(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TravelGuideStep",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath(`/admin/travel-guides/${travelGuideId}/edit`)
  revalidatePath("/travel-guide")
  return { success: true, data: undefined }
}

export async function deleteTravelGuideStepAction(
  id: string,
  travelGuideId: string
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await deleteTravelGuideStep(id)
  await writeAuditLog({
    userId: session.user.id,
    action: "DELETE",
    entity: "TravelGuideStep",
    entityId: id,
  })
  revalidatePath(`/admin/travel-guides/${travelGuideId}/edit`)
  revalidatePath("/travel-guide")
  return { success: true, data: undefined }
}

export async function reorderTravelGuideStepsAction(
  travelGuideId: string,
  orderedStepIds: string[]
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  await reorderTravelGuideSteps(travelGuideId, orderedStepIds)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TravelGuideStep",
    entityId: travelGuideId,
    newValues: { reordered: orderedStepIds },
  })
  revalidatePath(`/admin/travel-guides/${travelGuideId}/edit`)
  revalidatePath("/travel-guide")
  return { success: true, data: undefined }
}
