"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { travelGuideSchema, type TravelGuideInput } from "@/lib/validations/travel-guide.schema"
import { createTravelGuideAction, updateTravelGuideAction } from "@/app/admin/(protected)/travel-guides/actions"

interface TravelGuideFormProps {
  mode: "create" | "edit"
  travelGuideId?: string
  defaultValues?: Partial<TravelGuideInput>
}

export function TravelGuideForm({ mode, travelGuideId, defaultValues }: TravelGuideFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? travelGuideSchema : travelGuideSchema.partial()) as any,
    defaultValues: { isActive: true, label: "Primary Route", ...defaultValues },
  })

  function onSubmit(data: TravelGuideInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      if (mode === "create") {
        const result = await createTravelGuideAction(data)
        if (!result.success) {
          setErrorMsg(result.error)
          return
        }
        router.push(`/admin/travel-guides/${result.data.id}/edit`)
        return
      }
      const result = await updateTravelGuideAction(travelGuideId!, data)
      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg("Changes saved.")
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-4" noValidate>
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="originCity">Origin City <span className="text-red-500">*</span></Label>
            <Input id="originCity" placeholder="e.g. Manila" {...register("originCity")} />
            {errors.originCity && <p className="text-xs text-red-600">{errors.originCity.message as string}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="label">Travel Option Label <span className="text-red-500">*</span></Label>
            <Input id="label" placeholder="e.g. By Air, By Sea + Land (Alternative)" {...register("label")} />
            <p className="text-xs text-stone-400">
              A city can have more than one guide — use this to tell them apart, e.g. &ldquo;By Air&rdquo; vs. &ldquo;By Sea + Land&rdquo;.
            </p>
            {errors.label && <p className="text-xs text-red-600">{errors.label.message as string}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mapImageUrl">Map Image URL (optional)</Label>
          <Input id="mapImageUrl" placeholder="https://..." {...register("mapImageUrl")} />
          {errors.mapImageUrl && <p className="text-xs text-red-600">{errors.mapImageUrl.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="googleMapsUrl">Google Maps Route Link (optional)</Label>
          <Input id="googleMapsUrl" placeholder="https://maps.google.com/..." {...register("googleMapsUrl")} />
          <p className="text-xs text-stone-400">Shown as a &ldquo;View on Map&rdquo; button on the public page.</p>
          {errors.googleMapsUrl && <p className="text-xs text-red-600">{errors.googleMapsUrl.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Important Travel Notes (optional)</Label>
          <Textarea
            id="notes"
            rows={4}
            placeholder={"e.g. Book flights early during holidays.\nBuses to Naawan leave every 30 minutes until 8 PM."}
            {...register("notes")}
          />
          <p className="text-xs text-stone-400">One note per line — shown as a list below the steps on the public page.</p>
          {errors.notes && <p className="text-xs text-red-600">{errors.notes.message as string}</p>}
        </div>

        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input id="isActive" type="checkbox" className="h-4 w-4 rounded border-stone-300 text-emerald-600" {...register("isActive")} />
          <label htmlFor="isActive" className="text-sm font-medium text-stone-900 cursor-pointer">
            Active (visible publicly)
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "create" ? "Create & Continue" : "Save Changes"}
        </Button>
      </div>
    </form>
  )
}
