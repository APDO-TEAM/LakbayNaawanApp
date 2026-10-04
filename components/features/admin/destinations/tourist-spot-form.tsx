"use client"

import type React from "react"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2, MapPin } from "lucide-react"
import { LocationPickerModal } from "@/components/features/itinerary/location-picker-modal"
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
import { touristSpotSchema, type TouristSpotInput } from "@/lib/validations/tourist-spot.schema"
import { THEMES, DISPLAYED_THEME_VALUES } from "@/lib/constants/itinerary-themes"
import { slugify } from "@/lib/utils/format"
import { createSpotAction, updateSpotAction } from "@/app/admin/(protected)/destinations/actions"
import type { CategoryListItem } from "@/lib/services/categories.service"

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  slug: "Slug",
  shortDesc: "Short Description",
  description: "Description",
  address: "Address",
  lat: "Map Location",
  lng: "Map Location",
  categoryId: "Category",
  contactEmail: "Contact Email",
  newManagerEmail: "New Manager Email",
}

interface TouristSpotFormProps {
  mode: "create" | "edit"
  spotId?: string
  defaultValues?: Partial<TouristSpotInput>
  categories: CategoryListItem[]
  amenities: { id: string; name: string; icon: string | null }[]
  activities: { id: string; name: string; icon: string | null }[]
  diningOptions: { id: string; name: string }[]
  managers: { id: string; name: string | null; email: string }[]
}

export function TouristSpotForm({
  mode,
  spotId,
  defaultValues,
  categories,
  amenities,
  activities,
  diningOptions,
  managers,
}: TouristSpotFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [managerCredentialsResult, setManagerCredentialsResult] = useState<
    { email: string; tempPassword: string; emailSent: boolean } | null
  >(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [mapPickerOpen, setMapPickerOpen] = useState(false)
  const [pickedLabel, setPickedLabel] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors, isValid },
  } = useForm({
    // Edit mode must validate against the partial schema — create-only
    // fields like newManagerEmail aren't shown/editable here, so requiring
    // them against the full schema would fail validation on every save.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? touristSpotSchema : touristSpotSchema.partial()) as any,
    mode: "onChange",
    defaultValues: {
      status: mode === "create" ? "PUBLISHED" : "DRAFT",
      featured: false,
      amenityIds: [],
      activityIds: [],
      diningIds: [],
      themes: [],
      sendManagerCredentials: true,
      ...defaultValues,
    },
  })

  const nameValue = watch("name")
  const selectedAmenityIds = watch("amenityIds") ?? []
  const selectedActivityIds = watch("activityIds") ?? []
  const selectedDiningIds = watch("diningIds") ?? []
  const statusValue = watch("status")
  const newManagerEmailValue = watch("newManagerEmail")

  function handleNameBlur() {
    if (!defaultValues?.slug) {
      setValue("slug", slugify(nameValue ?? ""))
    }
  }

  function toggleAmenity(id: string) {
    const current = watch("amenityIds") ?? []
    setValue(
      "amenityIds",
      current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id]
    )
  }

  function toggleActivity(id: string) {
    const current = watch("activityIds") ?? []
    setValue(
      "activityIds",
      current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id]
    )
  }

  function toggleDining(id: string) {
    const current = watch("diningIds") ?? []
    setValue(
      "diningIds",
      current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id]
    )
  }

  function onSubmit(data: TouristSpotInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createSpotAction(data)
          : await updateSpotAction(spotId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg(mode === "create" ? "Tourist spot created!" : "Changes saved.")
      if (mode === "create" && result.data) {
        const credentials = "managerCredentials" in result.data ? result.data.managerCredentials : undefined
        if (credentials) {
          // Don't auto-redirect — the admin needs to see (and possibly copy)
          // the temporary password, especially if the email failed to send.
          setManagerCredentialsResult(credentials)
        } else {
          setTimeout(() => router.push("/admin/destinations"), 1200)
        }
      }
    })
  }

  const err = (field: keyof TouristSpotInput) =>
    errors[field]?.message as string | undefined

  // Inline field errors live inside their own tab's content, which Radix
  // unmounts when another tab is active — so without this, a validation
  // failure on a field in a non-visible tab fails the submit with zero
  // feedback to the admin. This surfaces it in the always-visible banner.
  function onInvalid(formErrors: typeof errors) {
    const firstField = Object.keys(formErrors)[0]
    if (!firstField) return
    const label = FIELD_LABELS[firstField] ?? firstField
    setSuccessMsg(null)
    setErrorMsg(`Please check the "${label}" field — it may be on a different tab.`)
  }

  return (
    <form
      onSubmit={handleSubmit(
        onSubmit as unknown as Parameters<typeof handleSubmit>[0],
        onInvalid as unknown as Parameters<typeof handleSubmit>[1]
      )}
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

      {managerCredentialsResult && (
        <div className={`rounded-xl border px-4 py-3 space-y-2 ${
          managerCredentialsResult.emailSent
            ? "bg-emerald-50 border-emerald-200"
            : "bg-amber-50 border-amber-200"
        }`}>
          {managerCredentialsResult.emailSent ? (
            <p className="text-sm text-emerald-800 font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Login credentials sent to {managerCredentialsResult.email}.
            </p>
          ) : (
            <>
              <p className="text-sm text-amber-800 font-medium flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Manager account created, but the credential email could not be sent.
              </p>
              <p className="text-xs text-amber-700">
                Share these login details with the manager yourself:
              </p>
              <div className="rounded-lg bg-white border border-amber-200 px-3 py-2 text-xs font-mono text-stone-700">
                Email: {managerCredentialsResult.email}<br />
                Temporary password: {managerCredentialsResult.tempPassword}
              </div>
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg"
            onClick={() => router.push("/admin/destinations")}
          >
            Continue to Tourist Spots
          </Button>
        </div>
      )}

      <Tabs defaultValue="basic" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 mb-4 sm:mb-6 bg-stone-100 p-1 rounded-xl">
          {["basic", "location", "pricing", "details", "contact", "content", "manager", "review"].map(
            (tab: string) => (
              <TabsTrigger
                key={tab}
                value={tab}
                className="rounded-lg capitalize text-xs px-3 py-1.5"
              >
                {tab === "pricing"
                  ? "Pricing & Hours"
                  : tab === "details"
                  ? "Amenities"
                  : tab === "contact"
                  ? "Links & Contact"
                  : tab === "content"
                  ? "Tips & Notes"
                  : tab === "manager"
                  ? "Manager Account"
                  : tab}
              </TabsTrigger>
            )
          )}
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
                  placeholder="Naawan White Beach"
                  {...register("name", { onBlur: handleNameBlur })}
                />
                {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">Slug *</Label>
                <Input id="slug" placeholder="naawan-white-beach" {...register("slug")} />
                {err("slug") && <p className="text-xs text-red-600">{err("slug")}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="shortDesc">Short Description *</Label>
              <Input
                id="shortDesc"
                placeholder="A brief, enticing description (max 280 chars)"
                {...register("shortDesc")}
              />
              {err("shortDesc") && <p className="text-xs text-red-600">{err("shortDesc")}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Full Description *</Label>
              <Textarea
                id="description"
                rows={5}
                placeholder="Detailed description of the tourist spot…"
                {...register("description")}
              />
              {err("description") && (
                <p className="text-xs text-red-600">{err("description")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select
                defaultValue={defaultValues?.categoryId ?? ""}
                onValueChange={(v) => setValue("categoryId", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat: CategoryListItem) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {err("categoryId") && (
                <p className="text-xs text-red-600">{err("categoryId")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>AI Itinerary Themes</Label>
              <p className="text-xs text-stone-500">
                Select every theme this spot fits — a destination can belong to more than one.
                The itinerary generator uses this to pick destinations for the tourist&apos;s chosen theme.
              </p>
              <Controller
                name="themes"
                control={control}
                render={({ field }) => (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {DISPLAYED_THEME_VALUES.map((themeValue) => {
                      const theme = THEMES.find((t) => t.value === themeValue)!
                      const checked = (field.value ?? []).includes(themeValue)
                      return (
                        <button
                          key={themeValue}
                          type="button"
                          onClick={() =>
                            field.onChange(
                              checked
                                ? (field.value ?? []).filter((v: string) => v !== themeValue)
                                : [...(field.value ?? []), themeValue]
                            )
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                            checked
                              ? "text-white"
                              : "bg-white border-stone-200 text-stone-600 hover:border-stone-300"
                          }`}
                          style={checked ? { backgroundColor: theme.color, borderColor: theme.color } : undefined}
                        >
                          {theme.label}
                        </button>
                      )
                    })}
                  </div>
                )}
              />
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

            <div className="space-y-1.5">
              <Label>Map Location *</Label>
              <div className="flex items-center gap-3 flex-wrap">
                <Button type="button" variant="outline" onClick={() => setMapPickerOpen(true)} className="gap-2">
                  <MapPin className="h-4 w-4" />
                  {watch("lat") ? "Change Location on Map" : "Find Location on Map"}
                </Button>
                {watch("lat") != null && watch("lng") != null && (
                  <span className="text-xs text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 truncate max-w-full">
                    📍 {pickedLabel ?? `${watch("lat")}, ${watch("lng")}`}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-400">Search or pin the exact location — latitude/longitude are saved automatically.</p>
              {(err("lat") || err("lng")) && (
                <p className="text-xs text-red-600">Please set the tourist spot&apos;s location on the map.</p>
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB: Pricing & Hours */}
        <TabsContent value="pricing" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Entrance Fees</h2>
            {mode === "edit" && (
              <p className="text-xs text-stone-500 -mt-2">
                Used only as a fallback when no Entrance Fee Schedule (above, before this form) is set.
                Add a schedule to configure different weekday, weekend, night, or holiday rates.
              </p>
            )}
            <Separator />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="adultFee">Adult Fee (₱)</Label>
                <Input
                  id="adultFee"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0 = Free"
                  {...register("adultFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
                />
                {err("adultFee") && <p className="text-xs text-red-600">{err("adultFee")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="childFee">Child Fee (₱)</Label>
                <Input
                  id="childFee"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0 = Free"
                  {...register("childFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
                />
                {err("childFee") && <p className="text-xs text-red-600">{err("childFee")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seniorFee">Senior/PWD Fee (₱)</Label>
                <Input
                  id="seniorFee"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0 = Free"
                  {...register("seniorFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
                />
                {err("seniorFee") && <p className="text-xs text-red-600">{err("seniorFee")}</p>}
              </div>
            </div>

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

        {/* TAB: Amenities & Activities */}
        <TabsContent value="details" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Amenities</h2>
            <Separator />
            <div className="flex flex-wrap gap-2">
              {amenities.map((a: { id: string; name: string; icon: string | null }) => {
                const selected = selectedAmenityIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAmenity(a.id)}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-stone-300 bg-white text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {a.name}
                  </button>
                )
              })}
            </div>

            <h2 className="font-semibold text-stone-900 pt-2">Activities</h2>
            <Separator />
            <div className="flex flex-wrap gap-2">
              {activities.map((a: { id: string; name: string; icon: string | null }) => {
                const selected = selectedActivityIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleActivity(a.id)}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                      selected
                        ? "border-sky-500 bg-sky-50 text-sky-700"
                        : "border-stone-300 bg-white text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {a.name}
                  </button>
                )
              })}
            </div>

            <h2 className="font-semibold text-stone-900 pt-2">Dining Options</h2>
            <p className="text-xs text-stone-500 -mt-2">
              Link existing dining places that are near or associated with this destination. They&apos;ll show up in a &quot;Where to Eat&quot; section on the public page.
            </p>
            <Separator />
            <div className="flex flex-wrap gap-2">
              {diningOptions.length === 0 ? (
                <p className="text-sm text-stone-400">No dining places added yet.</p>
              ) : (
                diningOptions.map((d: { id: string; name: string }) => {
                  const selected = selectedDiningIds.includes(d.id)
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDining(d.id)}
                      className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                        selected
                          ? "border-amber-500 bg-amber-50 text-amber-700"
                          : "border-stone-300 bg-white text-stone-600 hover:border-stone-400"
                      }`}
                    >
                      {d.name}
                    </button>
                  )
                })
              )}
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
                  placeholder="info@naawan.gov.ph"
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
                <Input
                  id="website"
                  placeholder="https://naawan.gov.ph"
                  {...register("website")}
                />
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

        {/* TAB: Tips & Notes */}
        <TabsContent value="content" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Safety Notes</h2>
            <Separator />
            <Textarea
              rows={4}
              placeholder="Important safety information for visitors…"
              {...register("safetyNotes")}
            />

            <h2 className="font-semibold text-stone-900 pt-2">Travel Tips</h2>
            <Separator />
            <Textarea
              rows={4}
              placeholder="Tips for getting there, best time to visit, what to bring…"
              {...register("travelTips")}
            />

            <h2 className="font-semibold text-stone-900 pt-2">Rules &amp; Regulations</h2>
            <Separator />
            <Textarea
              rows={4}
              placeholder="Visitor rules, prohibited items, conduct guidelines…"
              {...register("rulesAndRegulations")}
            />
          </div>
        </TabsContent>

        {/* TAB: Manager Account */}
        <TabsContent value="manager" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Status</h2>
            <Separator />

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                defaultValue={statusValue}
                onValueChange={(v) => setValue("status", v as TouristSpotInput["status"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
              {mode === "create" && (
                <p className="text-xs text-stone-500">
                  Defaults to Published — tourist spots added here have already gone through
                  offline accreditation and inspection.
                </p>
              )}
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
                  Feature this spot
                </label>
                <p className="text-xs text-stone-500">
                  Featured spots appear prominently on the homepage.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Manager Account</h2>
            <p className="text-xs text-stone-500 -mt-2">
              {mode === "create"
                ? "Every tourist spot needs a manager account. Creating this spot will create a new manager account for it."
                : "Every tourist spot needs a manager to handle day-to-day operations from the Manager Panel."}
            </p>
            <Separator />

            {mode === "edit" && (
              <div className="space-y-1.5">
                <Label>Assign Existing Manager</Label>
                <Select
                  defaultValue={defaultValues?.managerId ?? "none"}
                  onValueChange={(v) => setValue("managerId", v === "none" ? null : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No manager assigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No manager</SelectItem>
                    {managers.map((m: { id: string; name: string | null; email: string }) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name ?? m.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {mode === "create" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="newManagerName">Manager Name</Label>
                    <Input id="newManagerName" placeholder="Enter full name" {...register("newManagerName")} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="newManagerEmail">Manager Email <span className="text-red-500">*</span></Label>
                    <Input id="newManagerEmail" type="email" placeholder="Enter email address" {...register("newManagerEmail")} />
                    {err("newManagerEmail") && <p className="text-xs text-red-600">{err("newManagerEmail")}</p>}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="newManagerPhone">Phone Number</Label>
                  <Input id="newManagerPhone" placeholder="Enter phone number" {...register("newManagerPhone")} />
                </div>

                <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
                  <input
                    id="sendManagerCredentials"
                    type="checkbox"
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                    {...register("sendManagerCredentials")}
                  />
                  <div>
                    <label htmlFor="sendManagerCredentials" className="text-sm font-medium text-stone-900 cursor-pointer">
                      Send account credentials automatically
                    </label>
                    <p className="text-xs text-stone-500">
                      The system will generate a temporary password and email it to the manager.
                    </p>
                  </div>
                </div>

                {newManagerEmailValue && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 space-y-1">
                    <p className="text-xs font-semibold text-emerald-800">When this tourist spot is created, the system will:</p>
                    <ul className="text-xs text-emerald-700 space-y-0.5 list-disc list-inside">
                      <li>Create a manager account</li>
                      <li>Generate a temporary password</li>
                      {watch("sendManagerCredentials") && <li>Send credentials via email</li>}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        {/* TAB: Review */}
        <TabsContent value="review" className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Review Tourist Spot Information</h2>
            <p className="text-xs text-stone-500 -mt-2">Please review all information before saving.</p>
            <Separator />

            <ReviewRow label="Tourist Spot Information">
              <p className="font-medium text-stone-900">{nameValue || "—"}</p>
              <p className="text-stone-500">{watch("shortDesc") || "—"}</p>
            </ReviewRow>

            <ReviewRow label="Location">
              <p>{watch("address") || "—"}</p>
              <p className="text-stone-500">Lat/Lng: {watch("lat") ?? "—"}, {watch("lng") ?? "—"}</p>
            </ReviewRow>

            <ReviewRow label="Category">
              <p>{categories.find((c) => c.id === watch("categoryId"))?.name ?? "—"}</p>
            </ReviewRow>

            <ReviewRow label="Entrance Fees & Pricing">
              <p>Adult: {watch("adultFee") ?? "—"} · Child: {watch("childFee") ?? "—"} · Senior/PWD: {watch("seniorFee") ?? "—"}</p>
            </ReviewRow>

            <ReviewRow label="Operating Hours">
              <p>{watch("openingTime") || "—"} – {watch("closingTime") || "—"}</p>
            </ReviewRow>

            <ReviewRow label="Amenities">
              <p>{selectedAmenityIds.length > 0 ? amenities.filter((a) => selectedAmenityIds.includes(a.id)).map((a) => a.name).join(", ") : "None selected"}</p>
            </ReviewRow>

            <ReviewRow label="Activities">
              <p>{selectedActivityIds.length > 0 ? activities.filter((a) => selectedActivityIds.includes(a.id)).map((a) => a.name).join(", ") : "None selected"}</p>
            </ReviewRow>

            <ReviewRow label="Links & Contact">
              <p>{watch("contactPhone") || "—"} · {watch("contactEmail") || "—"}</p>
              <p className="text-stone-500">{watch("facebookUrl") || watch("googleMapsUrl") || "No links added"}</p>
            </ReviewRow>

            <ReviewRow label="Manager Information">
              {newManagerEmailValue ? (
                <p>New account: {watch("newManagerName") || "—"} ({newManagerEmailValue})</p>
              ) : (
                <p>{managers.find((m) => m.id === watch("managerId"))?.name ?? managers.find((m) => m.id === watch("managerId"))?.email ?? "No manager assigned"}</p>
              )}
            </ReviewRow>

            <ReviewRow label="Status">
              <p className="font-medium text-emerald-700">{statusValue}</p>
            </ReviewRow>
          </div>
        </TabsContent>
      </Tabs>

      <LocationPickerModal
        open={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        initialLat={watch("lat")}
        initialLng={watch("lng")}
        onConfirm={(label, lat, lng) => {
          setValue("lat", lat, { shouldValidate: true })
          setValue("lng", lng, { shouldValidate: true })
          setPickedLabel(label)
        }}
      />

      {mode === "create" && !isValid && Object.keys(errors).length > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
          Complete these required fields before creating: {[...new Set(Object.keys(errors).map((k) => FIELD_LABELS[k] ?? k))].join(", ")}
        </p>
      )}

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => router.push("/admin/destinations")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isPending || (mode === "create" && !isValid)}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[120px]"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : mode === "create" ? (
            "Create Tourist Spot"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}

function ReviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-stone-100 last:border-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-400 w-40 shrink-0 pt-0.5">{label}</p>
      <div className="flex-1 text-sm text-stone-700 space-y-0.5">{children}</div>
    </div>
  )
}
