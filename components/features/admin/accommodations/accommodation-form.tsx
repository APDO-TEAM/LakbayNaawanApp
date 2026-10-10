"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2, Hotel, Globe, MapPin, Upload } from "lucide-react"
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
  accommodationSchema,
  accommodationBaseSchema,
  type AccommodationInput,
  ACCOMMODATION_STATUSES,
  ACCOMMODATION_STATUS_LABELS,
} from "@/lib/validations/accommodation.schema"
import { slugify } from "@/lib/utils/format"
import {
  createAccommodationAction,
  updateAccommodationAction,
  uploadAccommodationImageAction,
  setAccommodationCoverImageAction,
} from "@/app/admin/(protected)/accommodations/actions"

interface AccommodationFormProps {
  mode: "create" | "edit"
  accommodationId?: string
  defaultValues?: Partial<AccommodationInput>
  coverImage?: string | null
  amenities: { id: string; name: string; icon: string | null }[]
  managers: { id: string; name: string | null; email: string }[]
}

export function AccommodationForm({
  mode,
  accommodationId,
  defaultValues,
  coverImage,
  amenities,
  managers,
}: AccommodationFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [managerCredentialsResult, setManagerCredentialsResult] = useState<
    { email: string; tempPassword: string; emailSent: boolean } | null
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
    formState: { errors },
  } = useForm({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? accommodationSchema : accommodationBaseSchema.partial()) as any,
    defaultValues: {
      status: "DRAFT",
      featured: false,
      amenityIds: [],
      sendManagerCredentials: true,
      ...defaultValues,
    },
  })

  const nameValue = watch("name")
  const shortDescValue = watch("shortDesc")
  const selectedAmenityIds = watch("amenityIds") ?? []
  const facebookUrlValue = watch("facebookUrl")
  const googleMapsUrlValue = watch("googleMapsUrl")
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

  function onSubmit(data: AccommodationInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createAccommodationAction(data)
          : await updateAccommodationAction(accommodationId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }

      if (mode === "create" && imageFile && result.data) {
        const fd = new FormData()
        fd.append("image", imageFile)
        const uploadResult = await uploadAccommodationImageAction(result.data.id, fd)
        if (uploadResult.success) {
          await setAccommodationCoverImageAction(result.data.id, uploadResult.data.id)
        }
      }

      setSuccessMsg(mode === "create" ? "Accommodation created!" : "Changes saved.")
      if (mode === "create" && result.data) {
        const credentials = "managerCredentials" in result.data ? result.data.managerCredentials : undefined
        if (credentials) {
          // Don't auto-redirect — the admin needs to see (and possibly copy)
          // the temporary password, especially if the email failed to send.
          setManagerCredentialsResult(credentials)
        } else {
          setTimeout(() => router.push("/admin/accommodations"), 1200)
        }
      }
    })
  }

  const err = (field: keyof AccommodationInput) =>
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
            onClick={() => router.push("/admin/accommodations")}
          >
            Continue to Accommodations
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">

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
              placeholder="e.g. Naawan Seaside Inn"
              {...register("name", { onBlur: handleNameBlur })}
            />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="slug">Slug <span className="text-red-500">*</span></Label>
            <Input id="slug" placeholder="naawan-seaside-inn" {...register("slug")} />
            {err("slug") && <p className="text-xs text-red-600">{err("slug")}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description <span className="text-red-500">*</span></Label>
          <Input
            id="shortDesc"
            placeholder='e.g. "cozy beachfront rooms with a view"'
            {...register("shortDesc")}
          />
          {err("shortDesc") && <p className="text-xs text-red-600">{err("shortDesc")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Describe this accommodation in detail…"
            {...register("description")}
          />
          {err("description") && <p className="text-xs text-red-600">{err("description")}</p>}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Status & Amenities</h2>
        <Separator />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Status <span className="text-red-500">*</span></Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOMMODATION_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {ACCOMMODATION_STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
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
                Feature this accommodation
              </label>
              <p className="text-xs text-stone-500">
                Featured places appear in AI itinerary recommendations.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Amenities</Label>
          <div className="flex flex-wrap gap-2 pt-1">
            {amenities.length === 0 ? (
              <p className="text-sm text-stone-400">No amenities set up yet.</p>
            ) : (
              amenities.map((a) => {
                const selected = selectedAmenityIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleAmenity(a.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                      selected
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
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
      </div>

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

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Contact & Links</h2>
        <Separator />

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="contactPhone">Phone Number</Label>
            <Input id="contactPhone" placeholder="+63 88 856-1234" {...register("contactPhone")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contactEmail">Email</Label>
            <Input id="contactEmail" placeholder="info@example.com" {...register("contactEmail")} />
            {err("contactEmail") && <p className="text-xs text-red-600">{err("contactEmail")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="website">Website</Label>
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

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Manager</h2>
        <p className="text-xs text-stone-500 -mt-2">
          A manager account can oversee multiple establishments across destinations, dining, and accommodations.
        </p>
        <Separator />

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

        {mode === "create" && (
          <>
            <Separator />
            <p className="text-xs text-stone-500">
              Or create a brand-new manager account for this accommodation instead of assigning an existing one.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="newManagerName">Manager Name</Label>
                <Input id="newManagerName" placeholder="Enter full name" {...register("newManagerName")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newManagerEmail">Manager Email</Label>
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
                <p className="text-xs font-semibold text-emerald-800">When this accommodation is created, the system will:</p>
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
                <Hotel className="h-8 w-8" />
                <span className="text-[11px] text-stone-400">
                  {mode === "create" ? "No photo selected yet" : "No photo yet"}
                </span>
              </div>
            )}
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-stone-400 mb-1">PREVIEW — how it appears in suggestions</p>
            <h3 className="font-bold text-stone-900 leading-tight">{nameValue || "Accommodation Name"}</h3>
            <p className="text-sm text-stone-500 mt-1 line-clamp-2">
              {shortDescValue || "A short description will appear here."}
            </p>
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
          onClick={() => router.push("/admin/accommodations")}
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
            "Create Accommodation"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
