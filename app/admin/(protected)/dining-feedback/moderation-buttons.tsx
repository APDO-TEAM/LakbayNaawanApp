"use client"

import { ReviewApprovalControls } from "@/components/shared/review-approval-controls"
import { approveDiningFeedbackAction, rejectDiningFeedbackAction } from "./actions"

export function DiningModerationButtons({ id, isApproved }: { id: string; isApproved: boolean }) {
  return <ReviewApprovalControls showStatus={false} isApproved={isApproved} approve={() => approveDiningFeedbackAction(id)} hide={() => rejectDiningFeedbackAction(id)} />
}
