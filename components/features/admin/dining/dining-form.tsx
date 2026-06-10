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
import { TimePicker } from "@/components/ui/time-picker"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { diningSchema, type DiningInput } from "@/lib/validations/dining.schema"
import { slugify } from "@/lib/utils/format"
import { createDiningAction, updateDiningAction } from "@/app/admin/dining/actions"

const MEAL_TYPE_OPTIONS = [
  { value: "BREAKFAST", label: "Breakfast" },
  { value: "LUNCH", label: "Lunch" },
  { value: "DINNER", label: "Dinner" },
  { value: "ALL_DAY", label: "All Day" },
  { value: "SNACKS", label: "Snacks / Merienda" },
] as const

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
      status: "ACTIVE",
      featured: false,
      mealTypes: [],
      ...defaultValues,
    },
  })

  const nameValue = watch("name")
  const selectedMealTypes = watch("mealTypes") ?? []
  const statusValue = watch("status")

  function handleNameBlur() {
    if (!defaultValues?.slug) {
      setValue("slug", slugify(nameValue ?? ""))
    }
  }

  function toggleMealType(type: string) {
    const current = (watch("mealTypes") ?? []) as string[]
    setValue(
      "mealTypes",
      current.includes(type)
        ? (current.filter((x) => x !== type) as DiningInput["mealTypes"])
        : ([...current, type] as DiningInput["mealTypes"])
    )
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
      setSuccessMsg(mode === "create" ? "Dining establishment created!" : "Changes saved.")
      if (mode === "create") {
        setTimeout(() => router.push("/admin/dining"), 1200)
      }
    })
  }

  const err = (field: keyof DiningInput) =>
    errors[field]?.message as string | undefined

  return (
    <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-6" noValidate>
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

      <Tabs defaultValue="basic" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 mb-4 sm:mb-6 bg-stone-100 p-1 rounded-xl">
          {[
            { value: "basic", label: "Basic Info" },
            { value: "location", label: "Location" },
            { value: "pricing", label: "Pricing & Hours" },
            { value: "contact", label: "Links & Contact" },
            { value: "content", label: "Details" },
            { value: "publish", label: "Publish" },
          ].map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="rounded-lg text-xs px-3 py-1.5"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* TAB: Basic Information */}
        <TabsContent value="basic" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Basic Information</h2>
            <Separator />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  placeholder="Naawan Seafood Restaurant"
                  {...register("name", { onBlur: handleNameBlur })}
                />
                {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">Slug *</Label>
                <Input id="slug" placeholder="naawan-seafood-restaurant" {...register("slug")} />
                {err("slug") && <p className="text-xs text-red-600">{err("slug")}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="shortDesc">Short Description *</Label>
              <Input
                id="shortDesc"
                placeholder="A brief description of this dining spot (max 280 chars)"
                {...register("shortDesc")}
              />
              {err("shortDesc") && <p className="text-xs text-red-600">{err("shortDesc")}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Full Description *</Label>
              <Textarea
                id="description"
                rows={5}
                placeholder="Detailed description of the dining establishment…"
                {...register("description")}
              />
              {err("description") && (
                <p className="text-xs text-red-600">{err("description")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cuisineType">Cuisine Type</Label>
              <Input
                id="cuisineType"
                placeholder="e.g. Filipino, Seafood, Grilled"
                {...register("cuisineType")}
              />
            </div>

            <div className="space-y-2">
              <Label>Meal Service</Label>
              <div className="flex flex-wrap gap-2">
                {MEAL_TYPE_OPTIONS.map(({ value, label }) => {
                  const selected = selectedMealTypes.includes(value as DiningInput["mealTypes"][number])
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => toggleMealType(value)}
                      className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                        selected
                          ? "border-orange-500 bg-orange-50 text-orange-700"
                          : "border-stone-300 bg-white text-stone-600 hover:border-stone-400"
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB: Location */}
        <TabsContent value="location" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Location</h2>
            <Separator />

            <div className="space-y-1.5">
              <Label htmlFor="address">Address *</Label>
              <Input
                id="address"
                placeholder="Barangay Poblacion, Naawan, Misamis Oriental"
                {...register("address")}
              />
              {err("address") && <p className="text-xs text-red-600">{err("address")}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="barangay">Barangay</Label>
              <Input id="barangay" placeholder="Poblacion" {...register("barangay")} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="lat">Latitude</Label>
                <Input
                  id="lat"
                  type="number"
                  step="any"
                  placeholder="8.470"
                  {...register("lat", { valueAsNumber: true })}
                />
                {err("lat") && <p className="text-xs text-red-600">{err("lat")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lng">Longitude</Label>
                <Input
                  id="lng"
                  type="number"
                  step="any"
                  placeholder="124.350"
                  {...register("lng", { valueAsNumber: true })}
                />
                {err("lng") && <p className="text-xs text-red-600">{err("lng")}</p>}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB: Pricing & Hours */}
        <TabsContent value="pricing" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Price Range</h2>
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="priceRangeMin">Min Price per Person (₱)</Label>
                <Input
                  id="priceRangeMin"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="e.g. 100"
                  {...register("priceRangeMin", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="priceRangeMax">Max Price per Person (₱)</Label>
                <Input
                  id="priceRangeMax"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="e.g. 500"
                  {...register("priceRangeMax", { valueAsNumber: true })}
                />
              </div>
            </div>
            <p className="text-xs text-stone-400">
              Leave blank if no fixed price range. This helps tourists budget their meals.
            </p>

            <h2 className="font-semibold text-stone-900 pt-2">Operating Hours</h2>
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Opens at</Label>
                <Controller
                  name="openingTime"
                  control={control}
                  render={({ field }) => (
                    <TimePicker
                      value={field.value ?? undefined}
                      onChange={(v) => field.onChange(v ?? "")}
                    />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Closes at</Label>
                <Controller
                  name="closingTime"
                  control={control}
                  render={({ field }) => (
                    <TimePicker
                      value={field.value ?? undefined}
                      onChange={(v) => field.onChange(v ?? "")}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB: Links & Contact */}
        <TabsContent value="contact" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Contact Information</h2>
            <Separator />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contactPhone">Phone Number</Label>
                <Input
                  id="contactPhone"
                  placeholder="+63 88 856-1234"
                  {...register("contactPhone")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contactEmail">Email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  placeholder="info@restaurant.com"
                  {...register("contactEmail")}
                />
                {err("contactEmail") && (
                  <p className="text-xs text-red-600">{err("contactEmail")}</p>
                )}
              </div>
            </div>

            <h2 className="font-semibold text-stone-900 pt-2">External Links</h2>
            <Separator />
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="website">Website URL</Label>
                <Input id="website" placeholder="https://..." {...register("website")} />
                {err("website") && <p className="text-xs text-red-600">{err("website")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="facebookUrl">Facebook Page URL</Label>
                <Input
                  id="facebookUrl"
                  placeholder="https://facebook.com/..."
                  {...register("facebookUrl")}
                />
                {err("facebookUrl") && (
                  <p className="text-xs text-red-600">{err("facebookUrl")}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="googleMapsUrl">Google Maps URL</Label>
                <Input
                  id="googleMapsUrl"
                  placeholder="https://maps.google.com/..."
                  {...register("googleMapsUrl")}
                />
                {err("googleMapsUrl") && (
                  <p className="text-xs text-red-600">{err("googleMapsUrl")}</p>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB: Details & Notes */}
        <TabsContent value="content" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Specialties</h2>
            <Separator />
            <Textarea
              rows={4}
              placeholder="List popular dishes or specialties of this establishment…"
              {...register("specialties")}
            />

            <h2 className="font-semibold text-stone-900 pt-2">Additional Notes</h2>
            <Separator />
            <Textarea
              rows={4}
              placeholder="Dress code, reservation requirements, parking info, etc."
              {...register("notes")}
            />
          </div>
        </TabsContent>

        {/* TAB: Publishing */}
        <TabsContent value="publish" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Publishing</h2>
            <Separator />

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                defaultValue={statusValue}
                onValueChange={(v) => setValue("status", v as DiningInput["status"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="TEMPORARILY_CLOSED">Temporarily Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
              <input
                id="featured"
                type="checkbox"
                className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                {...register("featured")}
              />
              <div>
                <label htmlFor="featured" className="text-sm font-medium text-stone-900 cursor-pointer">
                  Feature this establishment
                </label>
                <p className="text-xs text-stone-500">
                  Featured establishments appear in AI dining recommendations.
                </p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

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
            "Create Establishment"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
