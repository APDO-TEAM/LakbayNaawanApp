"use client"

import { useTransition } from "react"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { approveAccommodationFeedbackAction, rejectAccommodationFeedbackAction } from "./actions"

interface ModerationButtonsProps {
  id: string
  isApproved: boolean
}

export function AccommodationModerationButtons({ id, isApproved }: ModerationButtonsProps) {
  const [isPending, startTransition] = useTransition()

  function toggle() {
    startTransition(async () => {
      if (isApproved) {
        await rejectAccommodationFeedbackAction(id)
      } else {
        await approveAccommodationFeedbackAction(id)
      }
    })
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      disabled={isPending}
      className={`h-8 px-2.5 text-xs rounded-lg ${
        isApproved
          ? "text-red-600 hover:bg-red-50 hover:text-red-700"
          : "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
      }`}
      title={isApproved ? "Hide from public" : "Approve for public"}
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isApproved ? (
        <>
          <XCircle className="h-3.5 w-3.5 mr-1" />
          Hide
        </>
      ) : (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
          Approve
        </>
      )}
    </Button>
  )
}
