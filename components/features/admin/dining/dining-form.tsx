"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2, UtensilsCrossed, Globe, MapPin, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CredentialsEmailNotice } from "@/components/features/admin/shared/credentials-email-notice"
import type { EmailStatus } from "@/lib/services/email.service"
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
import {
  diningSchema,
  diningBaseSchema,
  type DiningInput,
  DINING_MEALS,
  DINING_MEAL_LABELS,
  DINING_AVAILABILITY_LABELS,
} from "@/lib/validations/dining.schema"
import { slugify } from "@/lib/utils/format"
import {
  createDiningAction,
  updateDiningAction,
  uploadDiningImageAction,
  setDiningCoverImageAction,
} from "@/app/admin/(protected)/dining/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { MANAGER_CREDENTIALS_RECIPIENT } from "@/lib/constants/email"

interface DiningFormProps {
  mode: "create" | "edit"
  diningId?: string
  defaultValues?: Partial<DiningInput>
  coverImage?: string | null
  tags: { id: string; name: string; icon: string | null }[]
  managers: { id: string; name: string | null; email: string }[]
  /** Tourist spots / accommodations this dining place can be at. */
  places?: { value: string; label: string }[]
}

export function DiningForm({ mode, diningId, defaultValues, coverImage, tags, managers, places = [] }: DiningFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [managerCredentialsResult, setManagerCredentialsResult] = useState<
    { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string } | null
  >(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)

  function handleImageSelect(file: File | null) {
    setImageFile(file)
    setImagePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return file ? URL.createObjectURL(file) : null
    })
  }

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<DiningInput>({
    // Edit mode must validate against the partial schema — create-only
    // fields like newManagerEmail aren't shown/editable here, so requiring
    // them against the full schema would fail validation on every save.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? diningSchema : diningBaseSchema.partial()) as any,
    defaultValues: {
      recommendedMeals: [],
      availability: "AVAILABLE",
      featured: false,
      tagIds: [],
      sendManagerCredentials: true,
      ...defaultValues,
    },
  })

  const confirm = useConfirm()
  // Leaving with unsaved changes asks first (Revision Report v3 §1.2)
  async function cancelEdit(to: string) {
    if (isDirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push(to)
  }

  const nameValue = watch("name")
  const shortDescValue = watch("shortDesc")
  const recommendedMealsValue = watch("recommendedMeals") ?? []
  const priceMinValue = watch("priceMin")
  const priceMaxValue = watch("priceMax")
  const facebookUrlValue = watch("facebookUrl")
  const googleMapsUrlValue = watch("googleMapsUrl")
  const placeSpotIdValue = watch("placeSpotId")
  const placeAccommodationIdValue = watch("placeAccommodationId")
  const selectedTagIds = watch("tagIds") ?? []
  const newManagerEmailValue = watch("newManagerEmail")

  function toggleTag(id: string) {
    const current = watch("tagIds") ?? []
    setValue(
      "tagIds",
      current.includes(id) ? current.filter((x: string) => x !== id) : [...current, id]
    )
  }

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

      if (mode === "create" && imageFile && result.data) {
        const fd = new FormData()
        fd.append("image", imageFile)
        const uploadResult = await uploadDiningImageAction(result.data.id, fd)
        if (uploadResult.success) {
          await setDiningCoverImageAction(result.data.id, uploadResult.data.id)
        }
      }

      setSuccessMsg(mode === "create" ? "Dining place created!" : "Changes saved.")
      if (mode === "create" && result.data) {
        const credentials = "managerCredentials" in result.data ? result.data.managerCredentials : undefined
        if (credentials) {
          // Don't auto-redirect — the admin needs to see (and possibly copy)
          // the temporary password, especially if the email failed to send.
          setManagerCredentialsResult(credentials)
        } else {
          setTimeout(() => router.push("/admin/dining"), 1200)
        }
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

      {managerCredentialsResult && (
        <div className={`rounded-xl border px-4 py-3 space-y-2 ${
          managerCredentialsResult.emailSent
            ? "bg-emerald-50 border-emerald-200"
            : "bg-amber-50 border-amber-200"
        }`}>
          <CredentialsEmailNotice
            email={managerCredentialsResult.email}
            tempPassword={managerCredentialsResult.tempPassword}
            emailStatus={managerCredentialsResult.emailStatus}
            emailError={managerCredentialsResult.emailError}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg"
            onClick={() => cancelEdit("/admin/dining")}
          >
            Continue to Dining
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">

      {/* Basic Information */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Basic Information</h2>
        <Separator />

        {mode === "create" && (
          <div className="space-y-1.5">
            <Label htmlFor="coverImageInput">Featured Image</Label>
            <label
              htmlFor="coverImageInput"
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-200 hover:border-emerald-400 transition-colors cursor-pointer overflow-hidden"
            >
              {imagePreviewUrl ? (
                <div className="relative w-full h-40">
                  <Image src={imagePreviewUrl} alt="Selected preview" fill className="object-cover" sizes="400px" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 py-8 text-stone-400">
                  <Upload className="h-6 w-6" />
                  <span className="text-sm font-medium">Click to upload or drag and drop</span>
                  <span className="text-xs">JPEG, PNG, WebP</span>
                </div>
              )}
              <input
                id="coverImageInput"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)}
              />
            </label>
            <p className="text-xs text-stone-500">
              You can add more photos after creating this listing.
            </p>
          </div>
        )}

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

      {/* Recommended Meals, Price, Status */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Recommended Meals & Status</h2>
        <Separator />

        {/* Recommended Meals */}
        <div className="space-y-1.5">
          <Label>Recommended For <span className="text-red-500">*</span></Label>
          <p className="text-xs text-stone-500">Select all that apply. This determines when this place appears in recommendations.</p>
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
                      onClick={() =>
                        field.onChange(
                          checked
                            ? field.value.filter((m: string) => m !== meal)
                            : [...(field.value ?? []), meal]
                        )
                      }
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
          {err("recommendedMeals") && <p className="text-xs text-red-600">{err("recommendedMeals")}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Price Range */}
          <div className="space-y-1.5">
            <Label htmlFor="priceMin">Min Price (₱, per person) <span className="text-red-500">*</span></Label>
            <Input
              id="priceMin"
              type="number"
              min={0}
              placeholder="e.g. 165"
              {...register("priceMin", { valueAsNumber: true })}
            />
            {err("priceMin") && <p className="text-xs text-red-600">{err("priceMin")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="priceMax">Max Price (₱, per person) <span className="text-red-500">*</span></Label>
            <Input
              id="priceMax"
              type="number"
              min={0}
              placeholder="e.g. 330"
              {...register("priceMax", { valueAsNumber: true })}
            />
            {err("priceMax") && <p className="text-xs text-red-600">{err("priceMax")}</p>}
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

      {/* Hours, Wait Time & Dietary Tags */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Hours, Wait Time & Dietary Tags</h2>
        <Separator />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
          <div className="space-y-1.5">
            <Label htmlFor="avgWaitMinutes">Avg. Wait Time (minutes)</Label>
            <Input
              id="avgWaitMinutes"
              type="number"
              min={0}
              placeholder="e.g. 15"
              {...register("avgWaitMinutes", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
            />
            {err("avgWaitMinutes") && <p className="text-xs text-red-600">{err("avgWaitMinutes")}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Food-Type / Dietary Tags</Label>
          <p className="text-xs text-stone-500">
            Only tag what this place actually offers (manage the list under Settings → Dining Tags).
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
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

        <div className="space-y-1.5">
          <Label htmlFor="samePlace">Same physical place as (optional)</Label>
          <select
            id="samePlace"
            className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm"
            value={placeSpotIdValue ? `spot:${placeSpotIdValue}` : placeAccommodationIdValue ? `stay:${placeAccommodationIdValue}` : ""}
            onChange={(e) => {
              const [kind, id] = e.target.value.split(":")
              setValue("placeSpotId", kind === "spot" ? id : null, { shouldDirty: true })
              setValue("placeAccommodationId", kind === "stay" ? id : null, { shouldDirty: true })
            }}
          >
            <option value="">Not part of another establishment</option>
            {places.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <p className="text-xs text-stone-500">For a restaurant inside a resort or tourist spot: visitors then review it from that place&apos;s one Review QR.</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="lat">Latitude (optional)</Label>
            <Input
              id="lat"
              type="number"
              step="any"
              placeholder="8.470"
              {...register("lat", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
            />
            {err("lat") && <p className="text-xs text-red-600">{err("lat")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lng">Longitude (optional)</Label>
            <Input
              id="lng"
              type="number"
              step="any"
              placeholder="124.350"
              {...register("lng", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
            />
            {err("lng") && <p className="text-xs text-red-600">{err("lng")}</p>}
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

      {/* Manager Account */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Manager Account</h2>
        <p className="text-xs text-stone-500 -mt-2">
          {mode === "create"
            ? "Every dining establishment needs a manager account. Creating this listing will create a new manager account for it."
            : "Every dining establishment needs a manager to handle day-to-day operations from the Manager Panel."}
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
                {managers.map((m) => (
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
                  The system will generate a temporary password and email the credentials to {MANAGER_CREDENTIALS_RECIPIENT}.
                </p>
              </div>
            </div>

            {newManagerEmailValue && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 space-y-1">
                <p className="text-xs font-semibold text-emerald-800">When this dining place is created, the system will:</p>
                <ul className="text-xs text-emerald-700 space-y-0.5 list-disc list-inside">
                  <li>Create a manager account</li>
                  <li>Generate a temporary password</li>
                  {watch("sendManagerCredentials") && <li>Email the credentials to {MANAGER_CREDENTIALS_RECIPIENT}</li>}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      </div>

      {/* Live preview */}
      <div className="lg:col-span-1 lg:sticky lg:top-6">
        <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
          <div className="relative h-36 bg-stone-100">
            {imagePreviewUrl || coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob: preview URLs aren't supported by next/image
              <img src={imagePreviewUrl ?? coverImage ?? ""} alt={nameValue || "Preview"} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-stone-300">
                <UtensilsCrossed className="h-8 w-8" />
                <span className="text-[11px] text-stone-400">
                  {mode === "create" ? "No photo selected yet" : "No photo yet"}
                </span>
              </div>
            )}
            {recommendedMealsValue.length > 0 && (
              <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                {recommendedMealsValue.map((meal: string) => (
                  <span key={meal} className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                    {DINING_MEAL_LABELS[meal as keyof typeof DINING_MEAL_LABELS]}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-stone-400 mb-1">PREVIEW — how it appears in suggestions</p>
            <h3 className="font-bold text-stone-900 leading-tight">{nameValue || "Restaurant Name"}</h3>
            <p className="text-sm text-stone-500 mt-1 line-clamp-2">
              {shortDescValue || "A short description will appear here."}
            </p>
            {(priceMinValue || priceMaxValue) ? (
              <p className="text-sm font-medium text-stone-700 mt-3">
                ₱{priceMinValue || 0} – ₱{priceMaxValue || 0} <span className="text-stone-400 font-normal">per person</span>
              </p>
            ) : null}
            <div className="flex items-center gap-2 mt-3">
              {facebookUrlValue && (
                <span className="flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[11px] font-semibold text-sky-700">
                  <Globe className="h-3 w-3" /> Facebook
                </span>
              )}
              {googleMapsUrlValue && (
                <span className="flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700">
                  <MapPin className="h-3 w-3" /> Maps
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => cancelEdit("/admin/dining")}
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
