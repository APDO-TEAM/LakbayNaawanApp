"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { deleteUser } from "@/lib/services/users.service"
import { writeAuditLog } from "@/lib/services/audit.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function deleteUserAction(id: string): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  if (session.user.id === id) {
    return { success: false, error: "You can't delete your own account." }
  }
  try {
    const user = await deleteUser(id)
    await writeAuditLog({
      userId: session.user.id,
      action: "DELETE",
      entity: "User",
      entityId: id,
      newValues: { name: user.name, email: user.email, role: user.role },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to delete user." }
  }
  revalidatePath("/admin/users")
  return { success: true, data: undefined }
}
