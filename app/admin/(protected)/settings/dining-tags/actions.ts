"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createDiningTag, updateDiningTag } from "@/lib/services/dining-tags.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { diningTagSchema } from "@/lib/validations/dining-tag.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createDiningTagAction(formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = diningTagSchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const tag = await createDiningTag(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "DiningTag",
    entityId: tag.id,
    newValues: { name: tag.name },
  })
  revalidatePath("/admin/settings/dining-tags")
  revalidatePath("/dining")
  return { success: true, data: undefined }
}

async function _updateDiningTagAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = diningTagSchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateDiningTag(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "DiningTag",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/settings/dining-tags")
  revalidatePath("/dining")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createDiningTagAction = friendlyDbErrors(_createDiningTagAction)
export const updateDiningTagAction = friendlyDbErrors(_updateDiningTagAction)
