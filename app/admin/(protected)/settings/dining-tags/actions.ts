"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createDiningTag, updateDiningTag } from "@/lib/services/dining-tags.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { diningTagSchema } from "@/lib/validations/dining-tag.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function createDiningTagAction(formData: unknown): Promise<ActionResult<void>> {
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

export async function updateDiningTagAction(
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
