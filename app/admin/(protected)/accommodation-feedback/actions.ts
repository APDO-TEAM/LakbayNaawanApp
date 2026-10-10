"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { setAccommodationFeedbackApproval } from "@/lib/services/accommodation-feedback.service"

export async function approveAccommodationFeedbackAction(id: string) {
  await requireAdmin()
  await setAccommodationFeedbackApproval(id, true)
  revalidatePath("/admin/accommodation-feedback")
  revalidatePath("/accommodations")
}

export async function rejectAccommodationFeedbackAction(id: string) {
  await requireAdmin()
  await setAccommodationFeedbackApproval(id, false)
  revalidatePath("/admin/accommodation-feedback")
  revalidatePath("/accommodations")
}
