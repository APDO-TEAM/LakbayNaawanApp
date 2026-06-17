"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  createDriver,
  updateDriver,
  setDriverAvailability,
  deleteDriver,
} from "@/lib/services/driver.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { driverSchema } from "@/lib/validations/driver.schema"
import type { DriverAvailability } from "@prisma/client"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createDriverAction(
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAdmin()
    const parsed = driverSchema.safeParse(formData)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid data" }
    }
    const driver = await createDriver(parsed.data)
    await writeAuditLog({
      userId: session.user.id,
      action: "CREATE",
      entity: "Driver",
      entityId: driver.id,
      newValues: { name: driver.name },
    })
    revalidatePath("/admin/drivers")
    return { success: true, data: { id: driver.id } }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to create driver" }
  }
}

export async function updateDriverAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  try {
    const session = await requireAdmin()
    const parsed = driverSchema.safeParse(formData)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid data" }
    }
    const driver = await updateDriver(id, parsed.data)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "Driver",
      entityId: id,
      newValues: { name: driver.name },
    })
    revalidatePath("/admin/drivers")
    return { success: true, data: undefined }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update driver" }
  }
}

export async function setDriverAvailabilityAction(
  id: string,
  availability: DriverAvailability
): Promise<ActionResult<void>> {
  try {
    const session = await requireAdmin()
    const driver = await setDriverAvailability(id, availability)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "Driver",
      entityId: id,
      newValues: { availability },
    })
    revalidatePath("/admin/drivers")
    return { success: true, data: undefined }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to update availability" }
  }
}

export async function deleteDriverAction(id: string): Promise<ActionResult<void>> {
  try {
    const session = await requireAdmin()
    await deleteDriver(id)
    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE",
      entity: "Driver",
      entityId: id,
    })
    revalidatePath("/admin/drivers")
    return { success: true, data: undefined }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Failed to delete driver" }
  }
}
