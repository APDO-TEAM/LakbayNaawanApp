"use client"

import { useEffect, useState, useTransition } from "react"
import { newSubmissionKey } from "@/lib/utils/submission-key"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { SearchableSelect } from "@/components/shared/searchable-select"
import { PH_PROVINCES, isPhilippines } from "@/lib/constants/provinces"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, CheckCircle2, AlertCircle, Users,
  MapPin, Star, Home, Mountain, BedDouble, ArrowRight, ArrowLeft,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { visitorLogSchema, VISIT_TYPE_CHOICES, VISIT_TYPE_LABELS, type VisitType } from "@/lib/validations/visitor-log.schema"
import { submitVisitorLogAction } from "@/app/(public)/scan/actions"
import { ReviewSession } from "@/components/features/reviews/review-session"
import type { ReviewService } from "@/lib/services/review-place.service"

interface PublicVisitorLogFormProps {
  /** The place's slug from the QR code — the server resolves the place from it. */
  slug: string
  placeName: string
  /** One type → the form opens directly; three → "Where are you checking in?" first (Revision Report v3 §10.2). */
  visitTypes: VisitType[]
  /**
   * #325: what can be reviewed here (the tourist spot / accommodation, and dining at the same place).
   * After a successful check-in the visitor may rate and review what they checked in for, or skip.
   */
  services: ReviewService[]
  /** What this QR checks in for, shown in the header: "Tourist Spot", "Accommodation" or both */
  subtitle: string
}

const CHOICE_ICONS: Record<VisitType, React.ReactNode> = {
  TOURIST_SPOT: <Mountain className="h-6 w-6" />,
  ACCOMMODATION: <BedDouble className="h-6 w-6" />,
  BOTH: <span className="flex"><Mountain className="h-6 w-6" /><BedDouble className="-ml-1 h-6 w-6" /></span>,
}

/** The check-in card. Its header names the step the visitor is on: the check-in, or the review after it (#415). */
export function PublicVisitorLogForm({ subtitle, ...props }: PublicVisitorLogFormProps) {
  const [reviewTitle, setReviewTitle] = useState<string | null>(null)
  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
      <div className="bg-emerald-50 border-b border-emerald-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
            {reviewTitle ? <Star className="h-5 w-5 text-emerald-600" /> : <Users className="h-5 w-5 text-emerald-600" />}
          </div>
          <div aria-live="polite">
            {reviewTitle ? (
              <>
                <p className="font-bold text-stone-900 text-base">{reviewTitle}</p>
                <p className="text-xs text-stone-500">Rate and review your visit to {props.placeName}</p>
              </>
            ) : (
              <>
                <p className="font-bold text-stone-900 text-base">Visitor Check-in <span className="font-semibold text-emerald-700">({subtitle})</span></p>
                <p className="text-xs text-stone-500">Fill in your group details below</p>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="p-5">
        <VisitorLogSteps {...props} onReviewTitle={setReviewTitle} />
      </div>
    </div>
  )
}

function VisitorLogSteps({ slug, placeName, visitTypes, services, onReviewTitle }: Omit<PublicVisitorLogFormProps, "subtitle"> & { onReviewTitle: (title: string | null) => void }) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  // #325: the check-in's pass to review, and where the visitor is after checking in
  const [checkIn, setCheckIn] = useState<{ id: string; token: string } | null>(null)
  const [after, setAfter] = useState<"choice" | "review" | "done">("choice")
  const [error, setError] = useState<string | null>(null)
  // Same key when Submit is pressed again, so it's saved once (#155)
  const [submission, setSubmission] = useState(newSubmissionKey)
  const choose = visitTypes.length > 1
  const [visitType, setVisitType] = useState<VisitType | null>(choose ? null : visitTypes[0])
  const [picked, setPicked] = useState(!choose)

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(visitorLogSchema),
    defaultValues: { groupSize: 1, maleCount: 0, femaleCount: 0 },
  })

  const groupSize = watch("groupSize")

  function onSubmit(data: unknown) {
    setError(null)
    startTransition(async () => {
      const result = await submitVisitorLogAction(slug, { ...(data as object), visitType }, submission)
      if (!result.success) {
        setError(result.error)
      } else {
        setSubmission(newSubmissionKey()) // "Log another group" is a new submission
        setCheckIn({ id: result.data.id, token: result.data.checkIn })
        setAfter("choice")
        setSubmitted(true)
      }
    })
  }

  // What this check-in may review: the spot and/or accommodation checked in for, plus dining there
  const reviewable = services.filter((sv) =>
    sv.kind === "DINING" ||
    (sv.kind === "SPOT" && visitType !== "ACCOMMODATION") ||
    (sv.kind === "ACCOMMODATION" && visitType !== "TOURIST_SPOT"))

  const reviewing = !!(submitted && after === "review" && checkIn)
  useEffect(() => { if (!reviewing) onReviewTitle(null) }, [reviewing, onReviewTitle])

  if (reviewing && checkIn) {
    return (
      <ReviewSession placeName={placeName} services={reviewable} sessionKey={`checkin:${checkIn.id}`} checkIn={checkIn.token} onFinish={() => setAfter("done")} onTitle={onReviewTitle} />
    )
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center py-6">
        {/* Success icon */}
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 mb-5">
          <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        </div>

        {after === "done" ? (
          <>
            <h2 className="text-2xl font-bold text-stone-900 mb-2">Thank You!</h2>
            <p className="text-stone-500 text-base max-w-sm leading-relaxed mb-6">Your check-in{reviewable.length ? " and feedback help" : " helps"} Naawan Tourism improve services. Safe travels!</p>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-stone-900 mb-2">Check-In Successful!</h2>
            <p className="text-stone-500 text-base max-w-sm leading-relaxed mb-2">
              Your {visitType === "ACCOMMODATION" ? "stay at" : "visit to"} <strong className="text-stone-700">{placeName}</strong> has been recorded
              {visitType && <> as <strong className="text-stone-700">{VISIT_TYPE_LABELS[visitType]}</strong></>}.
            </p>
            {reviewable.length > 0 && (
              <section aria-label="Rate your visit" className="mt-4 w-full max-w-xs rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-bold text-stone-900">How was your {visitType === "ACCOMMODATION" ? "stay" : "visit"}?</p>
                <p className="mb-3 text-xs text-stone-500">Rating and review are optional.</p>
                <Button type="button" onClick={() => setAfter("review")} className="h-11 w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-white">
                  <Star className="mr-2 h-4 w-4" />Rate &amp; Review
                </Button>
                <Button type="button" variant="ghost" onClick={() => setAfter("done")} className="mt-1 h-10 w-full rounded-xl text-stone-500">
                  Skip
                </Button>
              </section>
            )}
          </>
        )}

        {/* Next actions */}
        {(after === "done" || reviewable.length === 0) && (
          <div className="w-full space-y-2 max-w-xs">
            <Button asChild variant="outline" className="w-full rounded-xl h-11">
              <Link href="/destinations">
                <MapPin className="mr-2 h-4 w-4" />
                Explore More Destinations
              </Link>
            </Button>
            <Button asChild variant="ghost" className="w-full rounded-xl h-11 text-stone-500">
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Return to Home
              </Link>
            </Button>
          </div>
        )}

        <button
          onClick={() => { setSubmitted(false); setCheckIn(null); if (choose) { setPicked(false); setVisitType(null) } }}
          className="mt-6 text-xs text-stone-400 hover:underline"
        >
          Log another group
        </button>
      </div>
    )
  }

  if (!picked) {
    return (
      <div className="space-y-4">
        <div className="text-center">
          <h2 className="text-lg font-bold text-stone-900">Where are you checking in?</h2>
          <p className="text-sm text-stone-500">{placeName} is both a tourist spot and an accommodation.</p>
        </div>
        <div role="radiogroup" aria-label="Visit type" className="space-y-3">
          {visitTypes.map((t) => {
            const on = visitType === t
            return (
              <button key={t} type="button" role="radio" aria-checked={on} onClick={() => setVisitType(t)}
                className={cn("flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors",
                  on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-800 hover:border-emerald-300")}>
                <span className={cn("flex h-11 w-14 shrink-0 items-center justify-center rounded-xl", on ? "bg-white/15" : "bg-emerald-50 text-emerald-700")}>{CHOICE_ICONS[t]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{VISIT_TYPE_CHOICES[t].title}</span>
                  <span className={cn("block text-xs", on ? "text-white/85" : "text-stone-500")}>{VISIT_TYPE_CHOICES[t].hint}</span>
                </span>
                {on && <CheckCircle2 className="h-5 w-5 shrink-0" />}
              </button>
            )
          })}
        </div>
        <Button type="button" disabled={!visitType} onClick={() => setPicked(true)}
          className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base font-semibold">
          Next <ArrowRight className="ml-2 h-5 w-5" />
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
      {choose && visitType && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm">
          <span className="text-emerald-800">Visit type: <strong>{VISIT_TYPE_LABELS[visitType]}</strong></span>
          <button type="button" onClick={() => setPicked(false)} className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />Change
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="visitorName">Group Leader Name *</Label>
        <Input
          id="visitorName"
          placeholder="Juan dela Cruz"
          className="h-11 text-base"
          autoComplete="name"
          {...register("visitorName")}
        />
        {errors.visitorName && (
          <p className="text-xs text-red-600">{errors.visitorName.message as string}</p>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold text-stone-700 mb-2">Group Size *</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="groupSize" className="text-xs text-stone-500">Total</Label>
            <Input
              id="groupSize"
              type="number"
              min="1"
              className="h-11 text-base text-center"
              inputMode="numeric"
              {...register("groupSize", { valueAsNumber: true })}
            />
            {errors.groupSize && (
              <p className="text-xs text-red-600">{errors.groupSize.message as string}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="maleCount" className="text-xs text-stone-500">Male</Label>
            <Input
              id="maleCount"
              type="number"
              min="0"
              className="h-11 text-base text-center"
              inputMode="numeric"
              {...register("maleCount", { valueAsNumber: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="femaleCount" className="text-xs text-stone-500">Female</Label>
            <Input
              id="femaleCount"
              type="number"
              min="0"
              className="h-11 text-base text-center"
              inputMode="numeric"
              {...register("femaleCount", { valueAsNumber: true })}
            />
            {errors.femaleCount && (
              <p className="text-xs text-red-600">{errors.femaleCount.message as string}</p>
            )}
          </div>
        </div>
      </div>

      <Separator />

      <div className="space-y-1.5">
        <Label htmlFor="residence">City / Residence of Origin *</Label>
        <Input
          id="residence"
          placeholder="Cagayan de Oro City"
          className="h-11 text-base"
          {...register("residence")}
        />
        {errors.residence && (
          <p className="text-xs text-red-600">{errors.residence.message as string}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="province">Province{isPhilippines(watch("country")) && " *"}</Label>
          {/* #324: a searchable list of every Philippine province, not free text */}
          <SearchableSelect id="province" label="Province" options={PH_PROVINCES} value={watch("province") ?? ""}
            onChange={(v) => setValue("province", v, { shouldValidate: true })} placeholder="Select province" invalid={!!errors.province} />
          {errors.province && <p className="text-xs text-red-600">{errors.province.message as string}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="country">Country</Label>
          <Input id="country" placeholder="Philippines" className="h-11 text-base" {...register("country")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitPurpose">{visitType === "ACCOMMODATION" ? "Purpose of Stay" : "Purpose of Visit"}</Label>
        <Input
          id="visitPurpose"
          placeholder="Leisure, Family outing, School trip, Research…"
          className="h-11 text-base"
          {...register("visitPurpose")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Textarea
          id="notes"
          rows={2}
          placeholder="Any additional information…"
          className="resize-none"
          {...register("notes")}
        />
      </div>

      <p className="text-xs text-stone-400 leading-relaxed">
        By submitting, you consent to the collection of your visit information by the Naawan Tourism Office for statistical and planning purposes.
      </p>

      <Button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base font-semibold"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Recording check-in…
          </>
        ) : (
          <>
            <Users className="mr-2 h-5 w-5" />
            Submit Check-in
            {groupSize > 0 && <span className="ml-1 opacity-70">({groupSize})</span>}
          </>
        )}
      </Button>
    </form>
  )
}
