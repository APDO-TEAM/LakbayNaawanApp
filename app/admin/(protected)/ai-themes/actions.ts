"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { setThemeAssignments } from "@/lib/services/itinerary-themes.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import type { ItineraryTheme } from "@prisma/client"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _updateThemeAssignmentsAction(
  themeValue: ItineraryTheme,
  spotIds: string[]
): Promise<ActionResult<void>> {
  const session = await requireAdmin()
  try {
    await setThemeAssignments(themeValue, spotIds)
    await writeAuditLog({
      userId: session.user.id,
      action: "UPDATE",
      entity: "ItineraryTheme",
      entityId: themeValue,
      newValues: { spotIds },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update theme assignments." }
  }
  revalidatePath("/admin/ai-themes")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const updateThemeAssignmentsAction = friendlyDbErrors(_updateThemeAssignmentsAction)
