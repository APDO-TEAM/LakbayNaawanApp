"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { setManagerStatus } from "@/lib/services/users.service"
import { writeAuditLog } from "@/lib/services/audit.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

// Activate / Deactivate a Manager account instead of deleting it (#166). A deactivated
// manager can't sign in again; a session already open runs until logout or expiry, and
// their establishments stay public.
async function _setManagerStatusAction(id: string, status: "ACTIVE" | "INACTIVE"): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  if (status !== "ACTIVE" && status !== "INACTIVE") return { success: false, error: "Unknown status." }
  if (session.user.id === id) return { success: false, error: "You can't change your own account." }
  try {
    const user = await setManagerStatus(id, status)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      newValues: { status, name: user.name, email: user.email },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update the account." }
  }
  revalidatePath("/admin/users")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const setManagerStatusAction = friendlyDbErrors(_setManagerStatusAction)
