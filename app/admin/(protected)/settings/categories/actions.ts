"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { createCategory, updateCategory } from "@/lib/services/categories.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { categorySchema } from "@/lib/validations/category.schema"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _createCategoryAction(formData: unknown): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = categorySchema.safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const cat = await createCategory(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "Category",
    entityId: cat.id,
    newValues: { name: cat.name },
  })
  revalidatePath("/admin/settings/categories")
  return { success: true, data: undefined }
}

async function _updateCategoryAction(
  id: string,
  formData: unknown
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  const parsed = categorySchema.partial().safeParse(formData)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  await updateCategory(id, parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "UPDATE",
    entity: "Category",
    entityId: id,
    newValues: parsed.data as Record<string, unknown>,
  })
  revalidatePath("/admin/settings/categories")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const createCategoryAction = friendlyDbErrors(_createCategoryAction)
export const updateCategoryAction = friendlyDbErrors(_updateCategoryAction)
