"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createAmenity, updateAmenity } from "@/lib/services/amenities.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { amenitySchema } from "@/lib/validations/amenity.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createAmenityAction(formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = amenitySchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const amenity = await createAmenity(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Amenity",
    entityId: amenity.id,
    newValues: { name: amenity.name },
  })
  revalidatePath("/admin/settings/amenities")
  return { success: true, data: undefined }
}

async function _updateAmenityAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = amenitySchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateAmenity(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Amenity",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/settings/amenities")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createAmenityAction = friendlyDbErrors(_createAmenityAction)
export const updateAmenityAction = friendlyDbErrors(_updateAmenityAction)
