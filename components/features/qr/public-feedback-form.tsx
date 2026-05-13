"use client"

import { useState, useTransition } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, CheckCircle2, AlertCircle, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { feedbackSchema } from "@/lib/validations/feedback.schema"
import { submitFeedbackAction } from "@/app/(public)/feedback/actions"

interface PublicFeedbackFormProps {
  spotId: string
}

export function PublicFeedbackForm({ spotId }: PublicFeedbackFormProps) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hoveredStar, setHoveredStar] = useState(0)

  const { register, handleSubmit, control, watch, formState: { errors } } = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { rating: 0, comment: "", visitorName: "" },
  })

  const currentRating = watch("rating")

  function getRatingLabel(r: number): string {
    const labels = ["", "Poor", "Fair", "Good", "Great", "Excellent"]
    return labels[r] ?? ""
  }

  function onSubmit(data: unknown) {
    setError(null)
    startTransition(async () => {
      const result = await submitFeedbackAction(spotId, data)
      if (!result.success) {
        setError(result.error)
      } else {
        setSubmitted(true)
      }
    })
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 mb-4">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 mb-2">Thank You!</h2>
        <p className="text-stone-500 max-w-sm">
          Your feedback has been received. It helps us improve Naawan tourism for everyone.
        </p>
        <Button
          className="mt-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={() => setSubmitted(false)}
        >
          Submit Another Review
        </Button>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      className="space-y-5"
      noValidate
    >
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Star Rating */}
      <div className="space-y-2">
        <Label>Your Rating *</Label>
        <Controller
          name="rating"
          control={control}
          render={({ field }) => (
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => field.onChange(star)}
                    onMouseEnter={() => setHoveredStar(star)}
                    onMouseLeave={() => setHoveredStar(0)}
                    className="focus:outline-none"
                    aria-label={`Rate ${star} out of 5`}
                  >
                    <Star
                      className={cn(
                        "h-8 w-8 transition-colors",
                        star <= (hoveredStar || field.value)
                          ? "fill-amber-400 text-amber-400"
                          : "text-stone-200"
                      )}
                    />
                  </button>
                ))}
              </div>
              {(hoveredStar || currentRating) > 0 && (
                <span className="text-sm font-medium text-stone-600">
                  {getRatingLabel(hoveredStar || currentRating)}
                </span>
              )}
            </div>
          )}
        />
        {errors.rating && (
          <p className="text-xs text-red-600">{errors.rating.message as string}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comment">Your Comment</Label>
        <Textarea
          id="comment"
          rows={4}
          placeholder="Share your experience at this destination…"
          {...register("comment")}
        />
        {errors.comment && (
          <p className="text-xs text-red-600">{errors.comment.message as string}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitorName">Your Name (optional)</Label>
        <Input
          id="visitorName"
          placeholder="Juan dela Cruz"
          {...register("visitorName")}
        />
      </div>

      <p className="text-xs text-stone-400">
        Your feedback will be shared with the Naawan Tourism Office and the destination manager.
      </p>

      <Button
        type="submit"
        disabled={isPending || !currentRating}
        className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white h-11"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting…
          </>
        ) : (
          <>
            <Star className="mr-2 h-4 w-4" />
            Submit Feedback
          </>
        )}
      </Button>
    </form>
  )
}
