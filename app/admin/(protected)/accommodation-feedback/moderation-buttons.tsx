"use client"

import { ReviewApprovalControls } from "@/components/shared/review-approval-controls"
import { approveAccommodationFeedbackAction, rejectAccommodationFeedbackAction } from "./actions"

export function AccommodationModerationButtons({ id, isApproved }: { id: string; isApproved: boolean }) {
  return <ReviewApprovalControls showStatus={false} isApproved={isApproved} approve={() => approveAccommodationFeedbackAction(id)} hide={() => rejectAccommodationFeedbackAction(id)} />
}
