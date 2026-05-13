"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, CheckCircle2, AlertCircle, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { submitVisitorLogAction } from "@/app/(public)/scan/actions"

interface PublicVisitorLogFormProps {
  spotId: string
}

export function PublicVisitorLogForm({ spotId }: PublicVisitorLogFormProps) {
  const [isPending, startTransition] = useTransition()
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(visitorLogSchema),
    defaultValues: { groupSize: 1, maleCount: 0, femaleCount: 0 },
  })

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
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 mb-4">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 mb-2">Check-in Successful!</h2>
        <p className="text-stone-500 max-w-sm">
          Your visit has been recorded. Thank you for visiting Naawan!
        </p>
        <Button
          className="mt-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={() => setSubmitted(false)}
        >
          Log Another Group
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

      <div className="space-y-1.5">
        <Label htmlFor="visitorName">Group Leader Name *</Label>
        <Input
          id="visitorName"
          placeholder="Juan dela Cruz"
          {...register("visitorName")}
        />
        {errors.visitorName && (
          <p className="text-xs text-red-600">{errors.visitorName.message as string}</p>
        )}
      </div>

      <div>
        <p className="text-sm font-medium text-stone-700 mb-2">Group Size *</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="groupSize" className="text-xs text-stone-500">Total</Label>
            <Input
              id="groupSize"
              type="number"
              min="1"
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
              {...register("maleCount", { valueAsNumber: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="femaleCount" className="text-xs text-stone-500">Female</Label>
            <Input
              id="femaleCount"
              type="number"
              min="0"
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
        <Label htmlFor="residence">Residence / City of Origin *</Label>
        <Input
          id="residence"
          placeholder="Cagayan de Oro City"
          {...register("residence")}
        />
        {errors.residence && (
          <p className="text-xs text-red-600">{errors.residence.message as string}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="province">Province</Label>
          <Input id="province" placeholder="Misamis Oriental" {...register("province")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="country">Country</Label>
          <Input id="country" placeholder="Philippines" {...register("country")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visitPurpose">Purpose of Visit</Label>
        <Input
          id="visitPurpose"
          placeholder="Leisure, School Trip, Research, Family outing…"
          {...register("visitPurpose")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Textarea id="notes" rows={2} placeholder="Any additional notes…" {...register("notes")} />
      </div>

      <p className="text-xs text-stone-400">
        By submitting, you consent to the collection of your visit information by Naawan Tourism Office.
      </p>

      <Button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11"
        size="lg"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting…
          </>
        ) : (
          <>
            <Users className="mr-2 h-4 w-4" />
            Submit Check-in
          </>
        )}
      </Button>
    </form>
  )
}
