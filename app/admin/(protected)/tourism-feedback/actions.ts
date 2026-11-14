"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { markTourismFeedbackRead } from "@/lib/services/tourism-feedback.service"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

async function _markTourismFeedbackReadAction(ids: string[] | "ALL"): Promise<ActionResult<void>> {
  await requireAdmin()
  await markTourismFeedbackRead(ids === "ALL" ? "ALL" : ids.filter((i) => typeof i === "string").slice(0, 100))
  revalidatePath("/admin/tourism-feedback")
  return { success: true, data: undefined }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const markTourismFeedbackReadAction = friendlyDbErrors(_markTourismFeedbackReadAction)
