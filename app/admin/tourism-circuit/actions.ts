"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createCircuit,
  updateCircuit,
  upsertCircuitStops,
} from "@/lib/services/tourism-circuit.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import {
  tourismCircuitSchema,
  circuitStopSchema,
} from "@/lib/validations/tourism-circuit.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

export async function createCircuitAction(formData: unknown): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin()
  const parsed = tourismCircuitSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const circuit = await createCircuit(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TourismCircuit",
    entityId: circuit.id,
    newValues: { name: circuit.name },
  })
  revalidatePath("/admin/tourism-circuit")
  return { success: true, data: { id: circuit.id } }
}

export async function updateCircuitAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = tourismCircuitSchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateCircuit(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TourismCircuit",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/tourism-circuit")
  return { success: true, data: undefined }
}

export async function saveCircuitStopsAction(
  circuitId: string,
  stops: { spotId: string; sequence: number; notes?: string }[]
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = circuitStopSchema.safeParse({ circuitId, stops })
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await upsertCircuitStops(circuitId, stops)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TourismCircuit",
    entityId: circuitId,
    newValues: { stops: stops.length },
  })
  revalidatePath("/admin/tourism-circuit")
  return { success: true, data: undefined }
}
