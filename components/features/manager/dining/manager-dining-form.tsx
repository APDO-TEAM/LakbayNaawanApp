"use client"

import { useTransition, useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { TimePicker } from "@/components/ui/time-picker"
import {
  managerDiningUpdateSchema,
  type ManagerDiningUpdateInput,
} from "@/lib/validations/manager-establishment.schema"
import { DINING_MEALS, DINING_MEAL_LABELS } from "@/lib/validations/dining.schema"
import { updateManagerDiningAction } from "@/app/manager/(protected)/dining/actions"
import { toast } from "@/components/shared/toast"

interface ManagerDiningFormProps {
  diningId: string
  defaultValues: ManagerDiningUpdateInput
  tags: { id: string; name: string }[]
}

export function ManagerDiningForm({ diningId, defaultValues, tags }: ManagerDiningFormProps) {
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, control, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(managerDiningUpdateSchema),
    defaultValues,
  })

  const selectedTagIds = watch("tagIds") ?? []

  function toggleTag(id: string) {
    const current = watch("tagIds") ?? []
    setValue("tagIds", current.includes(id) ? current.filter((x) => x !== id) : [...current, id])
  }

  function onSubmit(data: unknown) {
    setSuccess(false)
    setError(null)
    startTransition(async () => {
      const result = await updateManagerDiningAction(diningId, data)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
      } else {
        toast.success("Changes saved successfully.")
        setSuccess(true)
        setTimeout(() => setSuccess(false), 3000)
      }
    })
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      className="space-y-6"
      noValidate
    >
      {success && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Changes saved successfully.
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Descriptions</h2>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description</Label>
          <Input id="shortDesc" placeholder="A brief, enticing description (max 280 chars)" {...register("shortDesc")} />
          {errors.shortDesc && <p className="text-xs text-red-600">{errors.shortDesc.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Full Description</Label>
          <Textarea id="description" rows={6} placeholder="Detailed description for visitors…" {...register("description")} />
          {errors.description && <p className="text-xs text-red-600">{errors.description.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="specialties">Specialties</Label>
          <Input id="specialties" placeholder="e.g. Grilled seafood, fresh lumpia" {...register("specialties")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" rows={3} placeholder="Anything else visitors should know…" {...register("notes")} />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Meals &amp; Pricing</h2>
        <Separator />
        <div className="space-y-1.5">
          <Label>Recommended Meals</Label>
          <Controller
            name="recommendedMeals"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-2 pt-1">
                {DINING_MEALS.map((meal) => {
                  const checked = (field.value ?? []).includes(meal)
                  return (
                    <button
                      key={meal}
                      type="button"
                      onClick={() => {
                        const current = field.value ?? []
                        field.onChange(checked ? current.filter((m) => m !== meal) : [...current, meal])
                      }}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                        checked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-stone-200 text-stone-600 hover:border-emerald-300"
                      }`}
                    >
                      {DINING_MEAL_LABELS[meal]}
                    </button>
                  )
                })}
              </div>
            )}
          />
          {errors.recommendedMeals && <p className="text-xs text-red-600">{errors.recommendedMeals.message as string}</p>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="priceMin">Minimum Price (₱)</Label>
            <Input id="priceMin" type="number" min={0} {...register("priceMin", { valueAsNumber: true })} />
            {errors.priceMin && <p className="text-xs text-red-600">{errors.priceMin.message as string}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="priceMax">Maximum Price (₱)</Label>
            <Input id="priceMax" type="number" min={0} {...register("priceMax", { valueAsNumber: true })} />
            {errors.priceMax && <p className="text-xs text-red-600">{errors.priceMax.message as string}</p>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Operating Hours</h2>
        <Separator />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Opens at</Label>
            <Controller
              name="openingTime"
              control={control}
              render={({ field }) => (
                <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
              )}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Closes at</Label>
            <Controller
              name="closingTime"
              control={control}
              render={({ field }) => (
                <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
              )}
            />
          </div>
        </div>
        <div className="space-y-1.5 max-w-xs">
          <Label htmlFor="avgWaitMinutes">Average Wait Time (minutes)</Label>
          <Input id="avgWaitMinutes" type="number" min={0} {...register("avgWaitMinutes", { valueAsNumber: true })} />
          {errors.avgWaitMinutes && <p className="text-xs text-red-600">{errors.avgWaitMinutes.message as string}</p>}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Tags</h2>
        <Separator />
        <div className="flex flex-wrap gap-2">
          {tags.length === 0 ? (
            <p className="text-sm text-stone-400">No dining tags set up yet.</p>
          ) : (
            tags.map((t) => {
              const checked = selectedTagIds.includes(t.id)
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTag(t.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    checked
                      ? "border-amber-500 bg-amber-50 text-amber-700"
                      : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                  }`}
                >
                  {t.name}
                </button>
              )
            })
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Contact &amp; Links</h2>
        <Separator />
        <div className="space-y-1.5">
          <Label htmlFor="contactPhone">Phone Number</Label>
          <Input id="contactPhone" placeholder="+63 88 856-1234" {...register("contactPhone")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="website">Website</Label>
          <Input id="website" placeholder="https://…" {...register("website")} />
          {errors.website && <p className="text-xs text-red-600">{errors.website.message as string}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="facebookUrl">Facebook Page URL</Label>
          <Input id="facebookUrl" placeholder="https://facebook.com/..." {...register("facebookUrl")} />
          {errors.facebookUrl && <p className="text-xs text-red-600">{errors.facebookUrl.message as string}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="googleMapsUrl">Google Maps URL</Label>
          <Input id="googleMapsUrl" placeholder="https://maps.google.com/..." {...register("googleMapsUrl")} />
          {errors.googleMapsUrl && <p className="text-xs text-red-600">{errors.googleMapsUrl.message as string}</p>}
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
