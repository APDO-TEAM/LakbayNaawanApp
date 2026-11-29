"use client"

import { ReviewApprovalControls } from "@/components/shared/review-approval-controls"
import { setReviewApprovalAction, type ReviewKind } from "@/app/manager/(protected)/reviews/actions"
import { toast } from "@/components/shared/toast"

/** Approve / Hide on the manager's own review pages (#165). */
export function ManagerReviewApproval({ kind, id, isApproved, showStatus = false }: { kind: ReviewKind; id: string; isApproved: boolean; showStatus?: boolean }) {
  const run = async (approved: boolean) => {
    const r = await setReviewApprovalAction(kind, id, approved)
    if (!r.success) { toast.error(r.error); throw new Error(r.error) }
  }
  return <ReviewApprovalControls showStatus={showStatus} isApproved={isApproved} approve={() => run(true)} hide={() => run(false)} />
}
