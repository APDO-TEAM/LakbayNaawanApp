"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/require-admin"
import { reviewThingToDo } from "@/lib/services/activity-offerings.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { reviewSchema } from "@/lib/validations/activity-offering.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

// Things to Do – Activity Review (#246): the Admin only approves or rejects; never edits or deletes
async function _reviewThingToDoAction(id: string, input: unknown): Promise<ActionResult> {
  const session = await requireAdmin()
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }
  const reason = parsed.data.decision === "REJECTED" ? parsed.data.reason : null
  const o = await reviewThingToDo(id, session.user.id, parsed.data.decision, reason)
  if (!o) return { success: false, error: "This activity was deleted by its manager." }
  await writeAuditLog({ userId: session.user.id, action: "UPDATE", entity: "ThingToDo", entityId: id, newValues: { approvalStatus: parsed.data.decision, rejectionReason: reason } })
  revalidatePath("/admin/activities")
  revalidatePath("/manager/activities")
  revalidatePath(`/destinations/${o.spot.slug}`)
  return { success: true, data: undefined }
}

export const reviewThingToDoAction = friendlyDbErrors(_reviewThingToDoAction)
