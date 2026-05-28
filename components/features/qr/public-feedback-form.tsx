"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, CheckCircle2, AlertCircle, Star,
  MapPin, Users, Home,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { feedbackSchema } from "@/lib/validations/feedback.schema"
import { submitFeedbackAction } from "@/app/(public)/feedback/actions"

interface PublicFeedbackFormProps {
  spotId: string
  spotName?: string
  spotSlug?: string
}

export function PublicFeedbackForm({ spotId, spotName, spotSlug }: PublicFeedbackFormProps) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  const [submittedRating, setSubmittedRating] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [hoveredStar, setHoveredStar] = useState(0)

  const { register, handleSubmit, control, watch, formState: { errors } } = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { rating: 0, comment: "", visitorName: "" },
  })

  const currentRating = watch("rating")

  function getRatingLabel(r: number): string {
    const labels = ["", "Poor", "Fair", "Good", "Great", "Excellent!"]
    return labels[r] ?? ""
  }

  function getRatingColor(r: number): string {
    if (r <= 2) return "text-red-600"
    if (r === 3) return "text-amber-600"
    return "text-emerald-600"
  }

  function onSubmit(data: unknown) {
    const rating = (data as { rating: number }).rating
    setError(null)
    startTransition(async () => {
      const result = await submitFeedbackAction(spotId, data)
      if (!result.success) {
        setError(result.error)
      } else {
        setSubmittedRating(rating)
        setSubmitted(true)
      }
    })
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center py-6">
        {/* Success icon */}
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 mb-5">
          <CheckCircle2 className="h-10 w-10 text-amber-600" />
        </div>

        {/* Rating recap */}
        <div className="flex gap-1 mb-4">
          {[1, 2, 3, 4, 5].map((star: number) => (
            <Star
              key={star}
              className={cn("h-7 w-7", star <= submittedRating ? "fill-amber-400 text-amber-400" : "text-stone-200")}
            />
          ))}
        </div>

        <h2 className="text-2xl font-bold text-stone-900 mb-2">Thank You!</h2>
        <p className="text-stone-500 text-base max-w-sm leading-relaxed mb-2">
          Your review of <strong className="text-stone-700">{spotName ?? "this destination"}</strong> has been submitted.
        </p>
        <p className="text-sm text-stone-400 mb-6">
          Your feedback helps the Naawan Tourism Office improve services for future visitors.
        </p>

        {/* Next actions */}
        <div className="w-full space-y-2 max-w-xs">
          <Button asChild className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11">
            <Link href="/destinations">
              <MapPin className="mr-2 h-4 w-4" />
              Explore More Destinations
            </Link>
          </Button>
          {spotSlug && (
            <Button asChild variant="outline" className="w-full rounded-xl h-11">
              <Link href={`/visit/${spotSlug}`}>
                <Users className="mr-2 h-4 w-4" />
                Log Group Visit
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="w-full rounded-xl h-11 text-stone-500">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              Return to Home
            </Link>
          </Button>
        </div>

        <button
          onClick={() => setSubmitted(false)}
          className="mt-6 text-xs text-stone-400 hover:underline"
        >
          Submit another review
        </button>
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
        <Label className="text-sm font-semibold text-stone-700">Your Rating *</Label>
        <Controller
          name="rating"
          control={control}
          render={({ field }) => (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex gap-1" role="group" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((star: number) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => field.onChange(star)}
                      onMouseEnter={() => setHoveredStar(star)}
                      onMouseLeave={() => setHoveredStar(0)}
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                      aria-label={`Rate ${star} out of 5 stars`}
                      aria-pressed={field.value === star}
                    >
                      <Star
                        className={cn(
                          "h-10 w-10 transition-colors",
                          star <= (hoveredStar || field.value)
                            ? "fill-amber-400 text-amber-400"
                            : "text-stone-200 hover:text-amber-200"
                        )}
                      />
                    </button>
                  ))}
                </div>
                {(hoveredStar || currentRating) > 0 && (
                  <span className={cn("text-base font-semibold transition-colors", getRatingColor(hoveredStar || currentRating))}>
                    {getRatingLabel(hoveredStar || currentRating)}
                  </span>
                )}
              </div>
              {!hoveredStar && !currentRating && (
                <p className="text-xs text-stone-400">Tap a star to rate</p>
              )}
            </div>
          )}
        />
        {errors.rating && (
          <p className="text-xs text-red-600">{errors.rating.message as string}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comment" className="text-sm font-semibold text-stone-700">Your Review</Label>
        <Textarea
          id="comment"
          rows={4}
          placeholder="Describe your experience — what did you enjoy? What could be improved?"
          className="resize-none text-base"
          {...register("comment")}
        />
        {errors.comment && (
          <p className="text-xs text-red-600">{errors.comment.message as string}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitorName" className="text-sm font-semibold text-stone-700">Your Name (optional)</Label>
        <Input
          id="visitorName"
          placeholder="Juan dela Cruz"
          className="h-11 text-base"
          autoComplete="name"
          {...register("visitorName")}
        />
      </div>

      <p className="text-xs text-stone-400 leading-relaxed">
        Your review will be shared with the Naawan Tourism Office and may be displayed publicly on this destination&apos;s page.
      </p>

      <Button
        type="submit"
        disabled={isPending || !currentRating}
        className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white h-12 text-base font-semibold"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Submitting review…
          </>
        ) : (
          <>
            <Star className={cn("mr-2 h-5 w-5", currentRating > 0 ? "fill-current" : "")} />
            Submit Review
            {currentRating > 0 && <span className="ml-1 opacity-70">— {getRatingLabel(currentRating)}</span>}
          </>
        )}
      </Button>
    </form>
  )
}
