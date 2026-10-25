"use client"

import { ReviewApprovalControls } from "@/components/shared/review-approval-controls"
import { approveFeedbackAction, rejectFeedbackAction } from "./actions"

export function ModerationButtons({ id, isApproved }: { id: string; isApproved: boolean }) {
  return <ReviewApprovalControls showStatus={false} isApproved={isApproved} approve={() => approveFeedbackAction(id)} hide={() => rejectFeedbackAction(id)} />
}
