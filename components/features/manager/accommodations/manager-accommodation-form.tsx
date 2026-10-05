"use client"

import { useTransition, useState } from "react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  managerAccommodationUpdateSchema,
  type ManagerAccommodationUpdateInput,
} from "@/lib/validations/manager-establishment.schema"
import { updateManagerAccommodationAction } from "@/app/manager/accommodations/actions"

interface ManagerAccommodationFormProps {
  accommodationId: string
  defaultValues: ManagerAccommodationUpdateInput
  amenities: { id: string; name: string }[]
}

export function ManagerAccommodationForm({ accommodationId, defaultValues, amenities }: ManagerAccommodationFormProps) {
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(managerAccommodationUpdateSchema),
    defaultValues,
  })

  const selectedAmenityIds = watch("amenityIds") ?? []

  function toggleAmenity(id: string) {
    const current = watch("amenityIds") ?? []
    setValue("amenityIds", current.includes(id) ? current.filter((x) => x !== id) : [...current, id])
  }

  function onSubmit(data: unknown) {
    setSuccess(false)
    setError(null)
    startTransition(async () => {
      const result = await updateManagerAccommodationAction(accommodationId, data)
      if (!result.success) {
        setError(result.error)
      } else {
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
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Amenities</h2>
        <Separator />
        <div className="flex flex-wrap gap-2">
          {amenities.length === 0 ? (
            <p className="text-sm text-stone-400">No amenities set up yet.</p>
          ) : (
            amenities.map((a) => {
              const checked = selectedAmenityIds.includes(a.id)
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAmenity(a.id)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    checked
                      ? "border-amber-500 bg-amber-50 text-amber-700"
                      : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                  }`}
                >
                  {a.name}
                </button>
              )
            })
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Contact &amp; Links</h2>
        <Separator />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="contactPhone">Phone Number</Label>
            <Input id="contactPhone" placeholder="+63 88 856-1234" {...register("contactPhone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contactEmail">Email</Label>
            <Input id="contactEmail" type="email" placeholder="info@establishment.ph" {...register("contactEmail")} />
            {errors.contactEmail && <p className="text-xs text-red-600">{errors.contactEmail.message as string}</p>}
          </div>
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
