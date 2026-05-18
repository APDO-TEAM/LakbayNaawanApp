"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { setFeedbackApproval, markFeedbackReviewed } from "@/lib/services/feedback.service"

export async function approveFeedbackAction(id: string) {
  await requireAdmin()
  await setFeedbackApproval(id, true)
  revalidatePath("/admin/feedback")
}

export async function rejectFeedbackAction(id: string) {
  await requireAdmin()
  await setFeedbackApproval(id, false)
  revalidatePath("/admin/feedback")
}

export async function markReviewedAction(id: string) {
  await requireAdmin()
  await markFeedbackReviewed(id)
  revalidatePath("/admin/feedback")
}
