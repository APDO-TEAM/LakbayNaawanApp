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
import { accommodationFeedbackSchema } from "@/lib/validations/accommodation-feedback.schema"
import { submitAccommodationFeedbackAction } from "@/app/(public)/accommodations/[slug]/actions"

interface AccommodationFeedbackFormProps {
  /** From the accommodation's QR code — the server resolves the place from it. */
  reviewToken: string
  accommodationName: string
}

export function AccommodationFeedbackForm({ reviewToken, accommodationName }: AccommodationFeedbackFormProps) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hoveredStar, setHoveredStar] = useState(0)

  const { register, handleSubmit, control, watch, formState: { errors } } = useForm({
    resolver: zodResolver(accommodationFeedbackSchema),
    defaultValues: { rating: 0, comment: "", visitorName: "" },
  })

  const currentRating = watch("rating")

  function onSubmit(data: unknown) {
    setError(null)
    startTransition(async () => {
      const result = await submitAccommodationFeedbackAction(reviewToken, data)
      if (!result.success) {
        setError(result.error)
      } else {
        setSubmitted(true)
      }
    })
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center py-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 mb-4">
          <CheckCircle2 className="h-8 w-8 text-sky-600" />
        </div>
        <h3 className="text-lg font-bold text-stone-900 mb-1">Thank you for your review!</h3>
        <p className="text-sm text-stone-500 max-w-sm">
          Your review of <strong>{accommodationName}</strong> will appear here once it&apos;s been reviewed by the Naawan Tourism Office.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])} className="space-y-4" noValidate>
      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-sm font-semibold text-stone-700">Your Rating *</Label>
        <Controller
          name="rating"
          control={control}
          render={({ field }) => (
            <div className="flex gap-1" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star: number) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => field.onChange(star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(0)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={field.value === star}
                >
                  <Star
                    className={cn(
                      "h-8 w-8 transition-colors",
                      star <= (hoveredStar || field.value)
                        ? "fill-amber-400 text-amber-400"
                        : "text-stone-200 hover:text-amber-200"
                    )}
                  />
                </button>
              ))}
            </div>
          )}
        />
        {errors.rating && <p className="text-xs text-red-600">{errors.rating.message as string}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comment" className="text-sm font-semibold text-stone-700">Your Review</Label>
        <Textarea
          id="comment"
          rows={3}
          placeholder="How was your stay? Tell us about the room, service, and amenities."
          className="resize-none"
          {...register("comment")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitorName" className="text-sm font-semibold text-stone-700">Your Name (optional)</Label>
        <Input id="visitorName" placeholder="Juan dela Cruz" autoComplete="name" {...register("visitorName")} />
      </div>

      <p className="text-xs text-stone-400">
        Reviews are moderated and will be shown publicly once approved by the Naawan Tourism Office.
      </p>

      <Button
        type="submit"
        disabled={isPending || !currentRating}
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11 font-semibold"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting…
          </>
        ) : (
          "Submit Review"
        )}
      </Button>
    </form>
  )
}
