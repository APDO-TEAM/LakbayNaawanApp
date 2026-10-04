"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { setDiningFeedbackApproval } from "@/lib/services/dining-feedback.service"

export async function approveDiningFeedbackAction(id: string) {
  await requireAdmin()
  await setDiningFeedbackApproval(id, true)
  revalidatePath("/admin/dining-feedback")
  revalidatePath("/dining")
}

export async function rejectDiningFeedbackAction(id: string) {
  await requireAdmin()
  await setDiningFeedbackApproval(id, false)
  revalidatePath("/admin/dining-feedback")
  revalidatePath("/dining")
}
