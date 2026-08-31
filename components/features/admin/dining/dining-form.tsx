"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  diningSchema,
  type DiningInput,
  DINING_CATEGORY_LABELS,
  DINING_PRICE_LABELS,
  DINING_AVAILABILITY_LABELS,
} from "@/lib/validations/dining.schema"
import { slugify } from "@/lib/utils/format"
import { createDiningAction, updateDiningAction } from "@/app/admin/(protected)/dining/actions"

interface DiningFormProps {
  mode: "create" | "edit"
  diningId?: string
  defaultValues?: Partial<DiningInput>
}

export function DiningForm({ mode, diningId, defaultValues }: DiningFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<DiningInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(diningSchema) as any,
    defaultValues: {
      category: "ALL_DAY",
      priceRange: "BUDGET",
      availability: "AVAILABLE",
      featured: false,
      ...defaultValues,
    },
  })

  const nameValue = watch("name")

  function handleNameBlur() {
    if (!defaultValues?.slug) {
      setValue("slug", slugify(nameValue ?? ""))
    }
  }

  function onSubmit(data: DiningInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createDiningAction(data)
          : await updateDiningAction(diningId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg(mode === "create" ? "Dining place created!" : "Changes saved.")
      if (mode === "create") {
        setTimeout(() => router.push("/admin/dining"), 1200)
      }
    })
  }

  const err = (field: keyof DiningInput) =>
    errors[field]?.message as string | undefined

  return (
    <form
      onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])}
      className="space-y-6"
      noValidate
    >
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

      {/* Basic Information */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Basic Information</h2>
        <Separator />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
            <Input
              id="name"
              placeholder="e.g. Naawan Seafood Grill"
              {...register("name", { onBlur: handleNameBlur })}
            />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="slug">Slug <span className="text-red-500">*</span></Label>
            <Input id="slug" placeholder="naawan-seafood-grill" {...register("slug")} />
            {err("slug") && <p className="text-xs text-red-600">{err("slug")}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description <span className="text-red-500">*</span></Label>
          <Input
            id="shortDesc"
            placeholder='e.g. "local breakfast meals" or "fresh seafood grills"'
            {...register("shortDesc")}
          />
          {err("shortDesc") && <p className="text-xs text-red-600">{err("shortDesc")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Describe this dining place in detail…"
            {...register("description")}
          />
          {err("description") && <p className="text-xs text-red-600">{err("description")}</p>}
        </div>
      </div>

      {/* Category, Price, Status */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Category & Status</h2>
        <Separator />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Category */}
          <div className="space-y-1.5">
            <Label>Category <span className="text-red-500">*</span></Label>
            <Controller
              name="category"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DINING_CATEGORY_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {err("category") && <p className="text-xs text-red-600">{err("category")}</p>}
          </div>

          {/* Price Range */}
          <div className="space-y-1.5">
            <Label>Price Range <span className="text-red-500">*</span></Label>
            <Controller
              name="priceRange"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select price range" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DINING_PRICE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {err("priceRange") && <p className="text-xs text-red-600">{err("priceRange")}</p>}
          </div>

          {/* Availability */}
          <div className="space-y-1.5">
            <Label>Availability <span className="text-red-500">*</span></Label>
            <Controller
              name="availability"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DINING_AVAILABILITY_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {err("availability") && <p className="text-xs text-red-600">{err("availability")}</p>}
          </div>
        </div>

        {/* Featured */}
        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input
            id="featured"
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300 text-emerald-600"
            {...register("featured")}
          />
          <div>
            <label htmlFor="featured" className="text-sm font-medium text-stone-900 cursor-pointer">
              Feature this dining place
            </label>
            <p className="text-xs text-stone-500">
              Featured places appear in AI dining recommendations.
            </p>
          </div>
        </div>
      </div>

      {/* Location */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Location</h2>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="address">Address <span className="text-red-500">*</span></Label>
          <Input
            id="address"
            placeholder="e.g. Barangay Poblacion, Naawan, Misamis Oriental"
            {...register("address")}
          />
          {err("address") && <p className="text-xs text-red-600">{err("address")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="barangay">Barangay</Label>
          <Input id="barangay" placeholder="e.g. Poblacion" {...register("barangay")} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="lat">Latitude (optional)</Label>
            <Input
              id="lat"
              type="number"
              step="any"
              placeholder="8.470"
              {...register("lat", { valueAsNumber: true })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lng">Longitude (optional)</Label>
            <Input
              id="lng"
              type="number"
              step="any"
              placeholder="124.350"
              {...register("lng", { valueAsNumber: true })}
            />
          </div>
        </div>
      </div>

      {/* Contact & Links */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Contact & Links</h2>
        <Separator />

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="contactPhone">Phone Number</Label>
            <Input id="contactPhone" placeholder="+63 88 856-1234" {...register("contactPhone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="facebookUrl">Facebook Page URL</Label>
            <Input
              id="facebookUrl"
              placeholder="https://facebook.com/..."
              {...register("facebookUrl")}
            />
            {err("facebookUrl") && <p className="text-xs text-red-600">{err("facebookUrl")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="googleMapsUrl">Google Maps URL</Label>
            <Input
              id="googleMapsUrl"
              placeholder="https://maps.google.com/..."
              {...register("googleMapsUrl")}
            />
            {err("googleMapsUrl") && <p className="text-xs text-red-600">{err("googleMapsUrl")}</p>}
          </div>
        </div>
      </div>

      {/* Additional Details */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Additional Details</h2>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="specialties">Specialties / Popular Dishes</Label>
          <Textarea
            id="specialties"
            rows={3}
            placeholder="e.g. Grilled Tuna, Kinilaw, Inato…"
            {...register("specialties")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={3}
            placeholder="Any other useful info (hours, seating, parking, etc.)…"
            {...register("notes")}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => router.push("/admin/dining")}
          disabled={isPending}
        >
          Cancel
        </Button>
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
          ) : mode === "create" ? (
            "Create Dining Place"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
