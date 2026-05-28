"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createTransportFare, updateTransportFare } from "@/lib/services/fare-rates.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { transportFareSchema } from "@/lib/validations/fare-rate.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

export async function createFareAction(formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = transportFareSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const fare = await createTransportFare(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "TransportFare",
    entityId: fare.id,
    newValues: { originName: fare.originName, destinationName: fare.destinationName },
  })
  revalidatePath("/admin/settings/fare-rates")
  return { success: true, data: undefined }
}

export async function updateFareAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = transportFareSchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateTransportFare(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "TransportFare",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/settings/fare-rates")
  return { success: true, data: undefined }
}
