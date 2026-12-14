"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { markManagerAccommodationFeedbackReviewedAction } from "@/app/manager/(protected)/accommodations/actions"

export function ManagerAccommodationFeedbackReviewButton({ feedbackId }: { feedbackId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleReview() {
    startTransition(async () => {
      await markManagerAccommodationFeedbackReviewedAction(feedbackId)
      router.refresh()
    })
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="rounded-xl shrink-0"
      onClick={handleReview}
      disabled={isPending}
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <>
          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
          Mark Reviewed
        </>
      )}
    </Button>
  )
}
