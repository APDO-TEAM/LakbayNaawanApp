"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, CheckCircle2, AlertCircle, Users,
  MapPin, Star, ArrowRight, Home,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { submitVisitorLogAction } from "@/app/(public)/scan/actions"

interface PublicVisitorLogFormProps {
  spotId: string
  spotName?: string
  spotSlug?: string
}

export function PublicVisitorLogForm({ spotId, spotName, spotSlug }: PublicVisitorLogFormProps) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(visitorLogSchema),
    defaultValues: { groupSize: 1, maleCount: 0, femaleCount: 0 },
  })

  const groupSize = watch("groupSize")

  function onSubmit(data: unknown) {
    setError(null)
    startTransition(async () => {
      const result = await submitVisitorLogAction(spotId, data)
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
        {/* Success icon */}
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 mb-5">
          <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        </div>

        <h2 className="text-2xl font-bold text-stone-900 mb-2">Check-in Recorded!</h2>
        <p className="text-stone-500 text-base max-w-sm leading-relaxed mb-2">
          Your visit to <strong className="text-stone-700">{spotName ?? "this destination"}</strong> has been logged.
        </p>
        <p className="text-sm text-stone-400 mb-6">
          Thank you for contributing to Naawan&apos;s tourism data. Safe travels!
        </p>

        {/* Next actions */}
        <div className="w-full space-y-2 max-w-xs">
          {spotSlug && (
            <Button asChild className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white h-11">
              <Link href={`/review/${spotSlug}`}>
                <Star className="mr-2 h-4 w-4" />
                Leave a Review
              </Link>
            </Button>
          )}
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

        <button
          onClick={() => setSubmitted(false)}
          className="mt-6 text-xs text-stone-400 hover:underline"
        >
          Log another group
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
          <Label htmlFor="province">Province</Label>
          <Input id="province" placeholder="Misamis Oriental" className="h-11 text-base" {...register("province")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="country">Country</Label>
          <Input id="country" placeholder="Philippines" className="h-11 text-base" {...register("country")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitPurpose">Purpose of Visit</Label>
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
