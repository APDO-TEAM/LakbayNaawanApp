"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, CheckCircle2, AlertCircle, Star, Mountain, BedDouble, UtensilsCrossed, ArrowLeft, Home } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { PhotoUploader } from "@/components/features/register/photo-uploader"
import { cn } from "@/lib/utils"
import { newSubmissionKey } from "@/lib/utils/submission-key"
import { feedbackSchema, MAX_REVIEW_PHOTOS, MAX_REVIEW_PHOTO_MB } from "@/lib/validations/feedback.schema"
import { submitFeedbackAction, uploadReviewPhotoAction } from "@/app/(public)/feedback/actions"
import { submitAccommodationFeedbackAction } from "@/app/(public)/accommodations/[slug]/actions"
import { submitDiningFeedbackAction } from "@/app/(public)/dining/[slug]/actions"
import type { ReviewKind, ReviewService } from "@/lib/services/review-place.service"

const KIND: Record<ReviewKind, { label: string; hint: string; placeholder: string; icon: typeof Mountain; card: string; solid: string }> = {
  SPOT: { label: "Tourist Spot", hint: "Share your experience about this destination.", placeholder: "How was your visit? Tell us about the place, activities and facilities.", icon: Mountain, card: "bg-emerald-700 hover:bg-emerald-800", solid: "bg-emerald-700 hover:bg-emerald-800" },
  ACCOMMODATION: { label: "Accommodation", hint: "Share your experience about your stay.", placeholder: "How was your stay? Tell us about the room, service and amenities.", icon: BedDouble, card: "bg-blue-600 hover:bg-blue-700", solid: "bg-blue-600 hover:bg-blue-700" },
  DINING: { label: "Dining", hint: "Share your experience about the food and service.", placeholder: "How was the food? Tell us about the dishes, service and wait time.", icon: UtensilsCrossed, card: "bg-orange-500 hover:bg-orange-600", solid: "bg-orange-500 hover:bg-orange-600" },
}

const keyOf = (s: ReviewService) => `${s.kind}:${s.target}`

/**
 * One Review QR, several services (Revision Report v3 §9.2): pick a service, review it,
 * then review another one or finish. A reviewed service shows "Already Reviewed" for
 * the rest of this browser session.
 */
export function ReviewSession({ placeName, services, sessionKey, checkIn, onFinish, onTitle }: {
  placeName: string
  services: ReviewService[]
  sessionKey: string
  /** #325: the signed check-in that lets this visitor review the tourist spot / accommodation */
  checkIn?: string
  /** Called on Finish instead of showing the Thank You page */
  onFinish?: () => void
  /** #415: the title of the step shown ("Tourist Spot Review"…), for a header around the session that carries it */
  onTitle?: (title: string) => void
}) {
  const storageKey = `naawan-reviewed:${sessionKey}`
  const [reviewed, setReviewed] = useState<string[]>([])
  const [current, setCurrent] = useState<ReviewService | null>(services.length === 1 ? services[0] : null)
  const [stage, setStage] = useState<"pick" | "form" | "done" | "finished">(services.length === 1 ? "form" : "pick")

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]") as string[]
      // Restoring browser-session state after hydration
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved.length) setReviewed(saved)
    } catch { /* private mode: in-memory only */ }
  }, [storageKey])

  function markReviewed(s: ReviewService) {
    const next = [...new Set([...reviewed, keyOf(s)])]
    setReviewed(next)
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* in-memory only */ }
  }

  const title = stage === "form" && current ? `${KIND[current.kind].label} Review` : "Rate & Review"
  useEffect(() => { onTitle?.(title) }, [onTitle, title])

  const remaining = services.filter((s) => !reviewed.includes(keyOf(s)))
  const open = (s: ReviewService) => { setCurrent(s); setStage("form") }

  if (stage === "finished") {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100"><CheckCircle2 className="h-9 w-9 text-emerald-600" /></div>
        <h2 className="text-2xl font-bold text-stone-900">Thank You!</h2>
        <p className="mt-2 max-w-xs text-sm text-stone-500">Your feedback helps us improve our services and provide a better experience for everyone.</p>
        <Button asChild className="mt-6 h-11 w-full max-w-xs rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white">
          <Link href="/"><Home className="mr-2 h-4 w-4" />Back to Homepage</Link>
        </Button>
      </div>
    )
  }

  if (stage === "form" && current) {
    return (
      <ServiceReviewForm
        service={current}
        checkIn={checkIn}
        onBack={services.length > 1 ? () => setStage("pick") : undefined}
        titled={!onTitle}
        onDone={() => { markReviewed(current); setStage("done") }}
      />
    )
  }

  const list = (
    <div role="list" aria-label="Services to review" className="space-y-3">
      {services.map((s) => {
        const k = KIND[s.kind]
        const done = reviewed.includes(keyOf(s))
        return done ? (
          <div key={keyOf(s)} role="listitem" className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-100 p-4 text-stone-500">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <span><span className="block font-semibold">{k.label}</span><span className="block text-xs">Already Reviewed</span></span>
          </div>
        ) : (
          <button key={keyOf(s)} role="listitem" type="button" onClick={() => open(s)}
            className={cn("flex w-full items-center gap-3 rounded-2xl p-4 text-left text-white shadow-sm transition-colors", k.card)}>
            <k.icon className="h-8 w-8 shrink-0" />
            <span className="min-w-0">
              <span className="block text-lg font-bold">{stage === "done" ? `Review ${k.label}` : k.label}</span>
              <span className="block text-xs text-white/90">{services.filter((x) => x.kind === s.kind).length > 1 ? s.name : k.hint}</span>
            </span>
          </button>
        )
      })}
    </div>
  )

  if (stage === "done") {
    return (
      <div className="space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100"><CheckCircle2 className="h-9 w-9 text-emerald-600" /></div>
          <h2 className="text-xl font-bold text-stone-900">Review Submitted Successfully!</h2>
          <p className="text-sm text-stone-500">Thank you for sharing your experience! It will appear once the Naawan Tourism Office approves it.</p>
        </div>
        {remaining.length > 0 && <h3 className="text-center font-bold text-stone-900">Would you like to review another service?</h3>}
        {services.length > 1 && list}
        <Button type="button" variant="outline" onClick={() => (onFinish ? onFinish() : setStage("finished"))} className="h-11 w-full rounded-xl border-emerald-700 text-emerald-800 font-semibold">
          Finish
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h2 className="text-center text-xl font-bold text-stone-900">What would you like to review?</h2>
      <p className="-mt-2 text-center text-sm text-stone-500">{placeName}</p>
      {list}
      {reviewed.length > 0 && (
        <Button type="button" variant="outline" onClick={() => (onFinish ? onFinish() : setStage("finished"))} className="h-11 w-full rounded-xl font-semibold">Finish</Button>
      )}
    </div>
  )
}

function ServiceReviewForm({ service, checkIn, onBack, onDone, titled = true }: { service: ReviewService; checkIn?: string; onBack?: () => void; onDone: () => void; titled?: boolean }) {
  const k = KIND[service.kind]
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [hovered, setHovered] = useState(0)
  // Same key when Submit is pressed again, so it's saved once (#155)
  const [submission, setSubmission] = useState(newSubmissionKey)
  const { register, handleSubmit, control, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { rating: 0, comment: "", visitorName: "", photoUrls: [] as string[] },
  })
  const rating = watch("rating")
  const photoUrls = watch("photoUrls") ?? []

  function onSubmit(data: unknown) {
    setError(null)
    startTransition(async () => {
      const result =
        service.kind === "SPOT" ? await submitFeedbackAction(service.target, data, submission, checkIn)
        : service.kind === "ACCOMMODATION" ? await submitAccommodationFeedbackAction(service.target, data, submission, checkIn)
        : await submitDiningFeedbackAction(service.target, data, submission)
      if (!result.success) setError(result.error)
      else { setSubmission(newSubmissionKey()); onDone() }
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])} className="space-y-4" noValidate aria-label={`${k.label} Review`}>
      <div className="flex items-center justify-between gap-2">
        {titled
          ? <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900"><k.icon className="h-6 w-6 text-emerald-700" />{k.label} Review</h2>
          : <h2 className="flex min-w-0 items-center gap-2 font-semibold text-stone-900"><k.icon className="h-5 w-5 shrink-0 text-emerald-700" />{service.name}</h2>}
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-stone-500 hover:text-stone-800">
            <ArrowLeft className="h-4 w-4" />Back
          </button>
        )}
      </div>
      {titled && <p className="-mt-2 text-sm text-stone-500">{service.name}</p>}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-sm font-semibold text-stone-700">Rating <span className="text-red-500">*</span></Label>
        <Controller
          name="rating"
          control={control}
          render={({ field }) => (
            <div className="flex items-center gap-1" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" onClick={() => field.onChange(star)} onMouseEnter={() => setHovered(star)} onMouseLeave={() => setHovered(0)}
                  aria-label={`Rate ${star} out of 5 stars`} aria-pressed={field.value === star}>
                  <Star className={cn("h-9 w-9 transition-colors", star <= (hovered || field.value) ? "fill-amber-400 text-amber-400" : "text-stone-200 hover:text-amber-200")} />
                </button>
              ))}
              {field.value > 0 && <span className="ml-auto text-sm text-stone-500">{field.value}/5</span>}
            </div>
          )}
        />
        {errors.rating && <p className="text-xs text-red-600">{errors.rating.message as string}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="comment" className="text-sm font-semibold text-stone-700">Review / Comment <span className="text-red-500">*</span></Label>
        <Textarea id="comment" rows={4} placeholder={k.placeholder} className="resize-none" {...register("comment")} />
        {errors.comment && <p className="text-xs text-red-600">{errors.comment.message as string}</p>}
      </div>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-stone-700">Add Photos <span className="font-normal text-stone-400">(Optional)</span></p>
        <PhotoUploader id="reviewPhotos" label="Review photo" value={photoUrls} max={MAX_REVIEW_PHOTOS} cover={false} upload={uploadReviewPhotoAction}
          onChange={(urls) => setValue("photoUrls", urls, { shouldValidate: true })}
          hint={`Upload photos from your actual visit or experience. JPG · PNG · WebP (max ${MAX_REVIEW_PHOTOS} photos, ${MAX_REVIEW_PHOTO_MB} MB each)`} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitorName" className="text-sm font-semibold text-stone-700">Your Name (optional)</Label>
        <Input id="visitorName" placeholder="Juan dela Cruz" autoComplete="name" {...register("visitorName")} />
      </div>

      <p className="text-xs text-stone-400">Reviews and photos are checked by the Naawan Tourism Office before they appear publicly.</p>

      <Button type="submit" disabled={isPending || !rating} className={cn("h-12 w-full rounded-xl text-base font-semibold text-white", k.solid)}>
        {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting…</> : "Submit Review"}
      </Button>
    </form>
  )
}
