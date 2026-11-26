"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, AlertCircle, CheckCircle2, Hotel, Globe, MapPin, Upload, Images, Sparkles, Phone, Mail,
  Clock, UserCog, Building2, X, Eye, Share2, Map as MapIcon, BedDouble,
} from "lucide-react"
import { FormSection } from "@/components/features/shared/form-section"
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
import {
  accommodationSchema,
  accommodationBaseSchema,
  type AccommodationInput,
  ACCOMMODATION_STATUSES,
  ACCOMMODATION_STATUS_LABELS,
  ACCOMMODATION_TYPES,
} from "@/lib/validations/accommodation.schema"
import { InlineLocationPicker } from "@/components/features/shared/inline-location-picker"
import { RoomRowsEditor, filledRooms, EMPTY_ROOM, type RoomRow } from "@/components/features/shared/room-rows-editor"
import {
  createAccommodationAction,
  updateAccommodationAction,
  uploadAccommodationImageAction,
  setAccommodationCoverImageAction,
  createRoomTypeAction,
} from "@/app/admin/(protected)/accommodations/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

const MAX_EXTRA_PHOTOS = 10

interface AccommodationFormProps {
  mode: "create" | "edit"
  accommodationId?: string
  defaultValues?: Partial<AccommodationInput>
  coverImage?: string | null
  amenities: { id: string; name: string; icon: string | null }[]
  managers: { id: string; name: string | null; email: string }[]
  /** Tourist spots, for "same place as" linking (Revision Report v2 §6.6). */
  spots?: { id: string; name: string; managerId?: string | null }[]
}

export function AccommodationForm({
  mode,
  accommodationId,
  defaultValues,
  coverImage,
  amenities,
  managers,
  spots = [],
}: AccommodationFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [managerCredentialsResult, setManagerCredentialsResult] = useState<
    { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" } | null
  >(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)

  // Additional photos picked on create — uploaded right after the listing is saved (v2 §6.1 B).
  const [extraPhotos, setExtraPhotos] = useState<{ file: File; url: string }[]>([])
  function addExtraPhotos(files: FileList | null) {
    if (!files) return
    const picked = Array.from(files).slice(0, Math.max(0, MAX_EXTRA_PHOTOS - extraPhotos.length))
    setExtraPhotos((prev) => [...prev, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))])
  }
  function removeExtraPhoto(idx: number) {
    setExtraPhotos((prev) => {
      URL.revokeObjectURL(prev[idx].url)
      return prev.filter((_, i) => i !== idx)
    })
  }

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

  const confirm = useConfirm()
  // Leaving with unsaved changes asks first (Revision Report v3 §1.2)
  async function cancelEdit(to: string) {
    if (isDirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push(to)
  }

  const nameValue = watch("name")
  const shortDescValue = watch("shortDesc")
  const selectedAmenityIds = watch("amenityIds") ?? []
  const facebookUrlValue = watch("facebookUrl")
  const googleMapsUrlValue = watch("googleMapsUrl")
  const newManagerEmailValue = watch("newManagerEmail")
  const managerIdValue = watch("managerId")
  const linkedSpot = spots.find((sp) => sp.id === watch("spotId"))
  const linkedSpotManager = linkedSpot?.managerId ? managers.find((m) => m.id === linkedSpot.managerId) ?? null : null
  const descriptionValue = watch("description")
  const barangayValue = watch("barangay")
  const contactPhoneValue = watch("contactPhone")
  const contactEmailValue = watch("contactEmail")
  const websiteValue = watch("website")

  const [rooms, setRooms] = useState<RoomRow[]>([EMPTY_ROOM])
  const latValue = watch("lat")
  const lngValue = watch("lng")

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
      if (mode === "create" && result.data) {
        for (const room of filledRooms(rooms)) {
          await createRoomTypeAction(result.data.id, { ...room, category: room.category || null })
        }
        for (const photo of extraPhotos) {
          const fd = new FormData()
          fd.append("image", photo.file)
          await uploadAccommodationImageAction(result.data.id, fd)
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
          <CredentialsEmailNotice
            email={managerCredentialsResult.email}
            tempPassword={managerCredentialsResult.tempPassword}
            emailStatus={managerCredentialsResult.emailStatus}
            emailError={managerCredentialsResult.emailError}
            emailDelivery={managerCredentialsResult.emailDelivery}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg"
            onClick={() => cancelEdit("/admin/accommodations")}
          >
            Continue to Accommodations
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">

      <FormSection badge="A" icon={Building2} title="Basic Information" description="Provide the general information about the accommodation.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
            <Input id="name" placeholder="e.g. Naawan Seaside Inn" {...register("name")} />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
            <p className="text-[11px] text-stone-400">The page link (slug) is made from the name automatically.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="accommodationType">Accommodation Type</Label>
            <select
              id="accommodationType"
              className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm"
              {...register("accommodationType", { setValueAs: (v) => (v === "" ? null : v) })}
            >
              <option value="">Select a type…</option>
              {ACCOMMODATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description <span className="text-red-500">*</span></Label>
          <Input id="shortDesc" maxLength={280} placeholder="e.g. Cozy beachfront rooms with a view" {...register("shortDesc")} />
          <div className="flex justify-between">
            <span className="text-xs text-red-600">{err("shortDesc")}</span>
            <span className="text-[11px] text-stone-400">{(shortDescValue ?? "").length}/280</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
          <Textarea id="description" rows={4} placeholder="Describe this accommodation in detail…" {...register("description")} />
          <div className="flex justify-between">
            <span className="text-xs text-red-600">{err("description")}</span>
            <span className="text-[11px] text-stone-400">{(descriptionValue ?? "").length} characters</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Status <span className="text-red-500">*</span></Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-label="Status"><SelectValue placeholder="Select status" /></SelectTrigger>
                  <SelectContent>
                    {ACCOMMODATION_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>{ACCOMMODATION_STATUS_LABELS[status]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <p className="text-[11px] text-stone-400">Active listings appear on Stay → Accommodation List.</p>
          </div>
        </div>
      </FormSection>

      <FormSection
        badge="B"
        icon={Images}
        title="Accommodation Photos"
        description="Featured/cover photo plus exterior, lobby, rooms, pool, dining area and other facilities."
      >
        {mode === "create" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="coverImageInput">Featured / Cover Photo</Label>
              <label
                htmlFor="coverImageInput"
                className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-200 hover:border-emerald-400 transition-colors cursor-pointer overflow-hidden"
              >
                {imagePreviewUrl ? (
                  <div className="relative w-full h-40">
                    <Image src={imagePreviewUrl} alt="Selected preview" fill className="object-cover" sizes="400px" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 py-10 text-stone-400">
                    <Upload className="h-6 w-6" />
                    <span className="text-sm font-medium">Click to upload</span>
                    <span className="text-xs">JPG, PNG, WebP</span>
                  </div>
                )}
                <input id="coverImageInput" type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                  onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extraPhotosInput">Additional Photos <span className="font-normal text-stone-400">({extraPhotos.length}/{MAX_EXTRA_PHOTOS})</span></Label>
              <div className="grid grid-cols-3 gap-2">
                {extraPhotos.map((p, i) => (
                  <div key={p.url} className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local blob: preview */}
                    <img src={p.url} alt={`Additional photo ${i + 1}`} className="h-full w-full object-cover" />
                    <button type="button" onClick={() => removeExtraPhoto(i)} aria-label={`Remove additional photo ${i + 1}`}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {extraPhotos.length < MAX_EXTRA_PHOTOS && (
                  <label htmlFor="extraPhotosInput"
                    className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-stone-200 text-stone-400 hover:border-emerald-400">
                    <Upload className="h-4 w-4" />
                    <span className="text-[11px] font-medium">Add photos</span>
                    <input id="extraPhotosInput" type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden"
                      onChange={(e) => { addExtraPhotos(e.target.files); e.target.value = "" }} />
                  </label>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-stone-500">Manage the cover and additional photos in <span className="font-semibold">Photos</span> at the top of this page.</p>
        )}
      </FormSection>

      <FormSection badge="C" icon={Sparkles} title="Amenities" description="Selected amenities appear on the public Accommodation Details page.">
        <div className="flex flex-wrap gap-2">
          {amenities.length === 0 ? (
            <p className="text-sm text-stone-400">No amenities set up yet.</p>
          ) : (
            amenities.map((a) => {
              const selected = selectedAmenityIds.includes(a.id)
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleAmenity(a.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                    selected ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                  }`}
                >
                  {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {a.name}
                </button>
              )
            })
          )}
        </div>
      </FormSection>

      <FormSection badge="D" icon={MapPin} title="Location" description="Set the exact location of the accommodation.">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="address">Address <span className="text-red-500">*</span></Label>
              <Input id="address" placeholder="e.g. Purok-4, Maputi, Naawan, Misamis Oriental" {...register("address")} />
              {err("address") && <p className="text-xs text-red-600">{err("address")}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="barangay">Barangay</Label>
              <Input id="barangay" placeholder="e.g. Maputi" {...register("barangay")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="latView">Latitude <span className="font-normal text-stone-400">(Auto-filled)</span></Label>
                <Input id="latView" readOnly tabIndex={-1} className="bg-stone-50" value={latValue != null ? Number(latValue).toFixed(6) : ""} placeholder="—" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lngView">Longitude <span className="font-normal text-stone-400">(Auto-filled)</span></Label>
                <Input id="lngView" readOnly tabIndex={-1} className="bg-stone-50" value={lngValue != null ? Number(lngValue).toFixed(6) : ""} placeholder="—" />
              </div>
            </div>
          </div>
          <InlineLocationPicker
            lat={latValue}
            lng={lngValue}
            onPick={(lat, lng, resolved) => {
              setValue("lat", lat, { shouldValidate: true })
              setValue("lng", lng, { shouldValidate: true })
              if (resolved.address) setValue("address", resolved.address, { shouldValidate: true })
              if (resolved.barangay) setValue("barangay", resolved.barangay, { shouldValidate: true })
            }}
          />
        </div>
      </FormSection>

      <FormSection badge="E" icon={Phone} title="Contact & Links" description="Provide contact information and online links.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="contactPhone">Phone Number</Label>
            <Input id="contactPhone" placeholder="e.g. 0927-699-3634" {...register("contactPhone")} />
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
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="facebookUrl">Facebook Page URL</Label>
            <Input id="facebookUrl" placeholder="https://facebook.com/..." {...register("facebookUrl")} />
            {err("facebookUrl") && <p className="text-xs text-red-600">{err("facebookUrl")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="googleMapsUrl">Google Maps URL</Label>
            <Input id="googleMapsUrl" placeholder="https://maps.google.com/..." {...register("googleMapsUrl")} />
            {err("googleMapsUrl") && <p className="text-xs text-red-600">{err("googleMapsUrl")}</p>}
          </div>
        </div>
      </FormSection>

      <FormSection badge="F" icon={Clock} title="Accommodation Information" description="Check-in and check-out times shown to tourists.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="checkInTime">Check-in Time</Label>
            <Input id="checkInTime" type="time" {...register("checkInTime")} />
            {err("checkInTime") && <p className="text-xs text-red-600">{err("checkInTime")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="checkOutTime">Check-out Time</Label>
            <Input id="checkOutTime" type="time" {...register("checkOutTime")} />
            {err("checkOutTime") && <p className="text-xs text-red-600">{err("checkOutTime")}</p>}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Same place as tourist spot</Label>
          <Select
            defaultValue={defaultValues?.spotId ?? "none"}
            onValueChange={(v) => setValue("spotId", v === "none" ? null : v)}
          >
            <SelectTrigger aria-label="Connected tourist spot"><SelectValue placeholder="Not linked" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Not linked</SelectItem>
              {spots.map((sp) => <SelectItem key={sp.id} value={sp.id}>{sp.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-stone-400">If this accommodation is part of a tourist spot (e.g. a resort), its rooms show on that destination&apos;s page.</p>
        </div>
      </FormSection>

      {mode === "create" && (
        <FormSection badge="G" icon={BedDouble} title="Room Accommodations" description="Add room types and individual rooms available at this accommodation.">
          <RoomRowsEditor rows={rooms} onChange={setRooms} />
          <p className="text-[11px] text-stone-400">Photos, beds and room amenities can be added per room after saving (Rooms on the edit page).</p>
        </FormSection>
      )}

      <FormSection badge="H" icon={UserCog} title="Manager Assignment" description="One manager can oversee multiple establishments.">
        <div className="space-y-1.5">
          <Label>Assign Existing Manager</Label>
          <Select
            value={managerIdValue ?? "none"}
            onValueChange={(v) => setValue("managerId", v === "none" ? null : v, { shouldDirty: true })}
          >
            <SelectTrigger aria-label="Assign existing manager"><SelectValue placeholder="No manager assigned" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No manager</SelectItem>
              {managers.map((m) => <SelectItem key={m.id} value={m.id}>{m.name ?? m.email}</SelectItem>)}
            </SelectContent>
          </Select>
          {/* #302: an accommodation at a tourist spot normally has that spot's manager; a different one is flagged */}
          {linkedSpotManager && managerIdValue && managerIdValue !== linkedSpotManager.id && (
            <div role="alert" className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <span>
                This accommodation is part of <strong>{linkedSpot?.name}</strong>, which is managed by <strong>{linkedSpotManager.name ?? linkedSpotManager.email}</strong>.
                Check that the manager chosen here is the right one.
              </span>
              <Button type="button" size="sm" variant="outline" className="shrink-0 rounded-lg border-amber-300 bg-white"
                onClick={() => setValue("managerId", linkedSpotManager.id, { shouldDirty: true })}>
                Use {linkedSpotManager.name ?? linkedSpotManager.email}
              </Button>
            </div>
          )}
        </div>

        {mode === "create" && (
          <div className="space-y-4 border-t border-stone-100 pt-4">
            <p className="text-xs text-stone-500">Or create a brand-new manager account for this accommodation instead of assigning an existing one.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="newManagerName">Manager Name</Label>
                <Input id="newManagerName" placeholder="Enter full name" {...register("newManagerName")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newManagerEmail">Manager Email</Label>
                <Input id="newManagerEmail" type="email" placeholder="Enter email address" {...register("newManagerEmail")} />
                {err("newManagerEmail") && <p className="text-xs text-red-600">{err("newManagerEmail")}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newManagerPhone">Phone Number</Label>
                <Input id="newManagerPhone" placeholder="Enter phone number" {...register("newManagerPhone")} />
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
              <input id="sendManagerCredentials" type="checkbox" className="h-4 w-4 rounded border-stone-300 text-emerald-600" {...register("sendManagerCredentials")} />
              <div>
                <label htmlFor="sendManagerCredentials" className="text-sm font-medium text-stone-900 cursor-pointer">Send account credentials automatically</label>
                <p className="text-xs text-stone-500">The system will generate a temporary password and email the credentials to the manager&apos;s email address.</p>
              </div>
            </div>
            {newManagerEmailValue && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 space-y-1">
                <p className="text-xs font-semibold text-emerald-800">When this accommodation is created, the system will:</p>
                <ul className="text-xs text-emerald-700 space-y-0.5 list-disc list-inside">
                  <li>Create a manager account</li>
                  <li>Generate a temporary password</li>
                  {watch("sendManagerCredentials") && <li>Email the credentials to {watch("newManagerEmail")}</li>}
                </ul>
              </div>
            )}
          </div>
        )}
      </FormSection>

      </div>

      {/* Live preview */}
      <div className="lg:col-span-1 lg:sticky lg:top-6">
        <section className="bg-white rounded-2xl border border-stone-200 overflow-hidden" aria-label="Live preview">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-stone-100">
            <Eye className="h-4 w-4 text-emerald-700" />
            <div>
              <p className="text-sm font-semibold text-stone-900">Live Preview</p>
              <p className="text-[11px] text-stone-400">This is how it will appear to tourists</p>
            </div>
          </div>
          <div className="relative h-40 bg-stone-100">
            {imagePreviewUrl || coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob: preview URLs aren't supported by next/image
              <img src={imagePreviewUrl ?? coverImage ?? ""} alt={nameValue || "Preview"} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-stone-300">
                <Hotel className="h-8 w-8" />
                <span className="text-[11px] text-stone-400">No image uploaded yet</span>
              </div>
            )}
          </div>
          <div className="p-4 space-y-3">
            <div>
              <h3 className="font-bold text-stone-900 leading-tight">{nameValue || "Accommodation Name"}</h3>
              <p className="flex items-center gap-1 text-xs text-stone-500 mt-1">
                <MapPin className="h-3 w-3 text-emerald-600" />{barangayValue ? `${barangayValue}, ` : "Barangay, "}Naawan, Misamis Oriental
              </p>
              <p className="text-sm text-stone-500 mt-1 line-clamp-2">{shortDescValue || "A short description will appear here once you fill in the details."}</p>
            </div>
            {selectedAmenityIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {amenities.filter((a) => selectedAmenityIds.includes(a.id)).map((a) => (
                  <span key={a.id} className="rounded-md border border-stone-200 px-2 py-0.5 text-[11px] text-stone-600">{a.name}</span>
                ))}
              </div>
            )}
            <div className="flex items-center gap-3 rounded-xl border border-stone-100 bg-stone-50 px-3 py-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><BedDouble className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold text-stone-900">Room Accommodations</p>
                <p className="text-xs text-stone-500">{filledRooms(rooms).length ? `${filledRooms(rooms).length} room${filledRooms(rooms).length !== 1 ? "s" : ""} added` : "No rooms added yet."}</p>
              </div>
            </div>
            <ul className="space-y-1.5 border-t border-stone-100 pt-3 text-xs">
              {([
                [Phone, contactPhoneValue],
                [Mail, contactEmailValue],
                [Globe, websiteValue],
                [Share2, facebookUrlValue],
                [MapIcon, googleMapsUrlValue],
              ] as const).map(([Icon, value], i) => (
                <li key={i} className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className={value ? "truncate text-stone-700" : "text-stone-400"}>{value || "Not provided yet"}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => cancelEdit("/admin/accommodations")}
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
