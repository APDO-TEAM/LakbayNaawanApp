"use client"

import { useState, useTransition } from "react"
import { newSubmissionKey } from "@/lib/utils/submission-key"
import type React from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller, type Resolver } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, AlertCircle, CheckCircle2, Upload, FileText,
  MapPin, UtensilsCrossed, Hotel, X, Info, Copy, Wand2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { TimePicker } from "@/components/ui/time-picker"
import { InlineLocationPicker } from "@/components/features/shared/inline-location-picker"
import { RoomRowsEditor, filledRooms, EMPTY_ROOM, type RoomRow } from "@/components/features/shared/room-rows-editor"
import { ChipMultiSelect } from "@/components/features/register/chip-multi-select"
import { cn } from "@/lib/utils"
import {
  establishmentApplicationSchema,
  type EstablishmentApplicationInput,
  APPLICATION_ESTABLISHMENT_TYPES,
  APPLICATION_ESTABLISHMENT_TYPE_LABELS,
  APPLICATION_DINING_MEALS,
  APPLICATION_DINING_MEAL_LABELS,
  MAX_APPLICATION_PHOTOS,
} from "@/lib/validations/establishment-application.schema"
import { uploadBusinessPermitAction, submitApplicationAction } from "@/app/(public)/register/actions"
import { PhotoUploader } from "@/components/features/register/photo-uploader"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { submitManagerApplicationAction } from "@/app/manager/(protected)/establishments/actions"
import type { ApplicationEstablishmentType } from "@prisma/client"

const TYPE_ICONS = {
  DESTINATION: MapPin,
  DINING: UtensilsCrossed,
  ACCOMMODATION: Hotel,
} as const

// react-hook-form needs one concrete shape to key its internal state off of.
// The actual validation (and the narrower, per-type shape sent to the
// server) comes from establishmentApplicationSchema's discriminated union —
// this is just every field across all three branches, optional except what's
// always required, so the same form instance can carry whichever type is
// currently selected. Unused fields for the current type are simply left
// out of the final submission by the schema (extra object keys are stripped
// by the matching union member during validation).
interface EstablishmentApplicationFormValues {
  establishmentType: ApplicationEstablishmentType
  name: string
  shortDesc?: string
  description: string
  address: string
  barangay?: string
  lat?: number
  lng?: number
  contactPhone?: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  businessPermitKey: string
  photoUrls: string[]
  // Destination-only
  categoryId?: string
  amenityIds: string[]
  activityIds: string[]
  adultFee?: number
  childFee?: number
  seniorFee?: number
  safetyNotes?: string
  travelTips?: string
  rulesAndRegulations?: string
  // Dining-only
  recommendedMeals: ("BREAKFAST" | "LUNCH" | "DINNER")[]
  tagIds: string[]
  priceMin?: number
  priceMax?: number
  avgWaitMinutes?: number
  specialties?: string
  notes?: string
  menuPhotoUrls: string[]
  // Accommodation-only
  accommodationType?: string
  // Shared by Destination + Dining + Accommodation, but not by every type at once
  openingTime?: string
  closingTime?: string
  contactEmail?: string
  website?: string
  facebookUrl?: string
  googleMapsUrl?: string
}

interface LookupOption {
  id: string
  name: string
}

/** One of the manager's own establishments, used as the Auto-Fill source (Revision Report v3 §6.2). */
export interface SourceEstablishment {
  id: string
  typeLabel: string
  name: string
  shortDesc: string | null
  description: string
  address: string
  barangay: string | null
  lat: number | null
  lng: number | null
  contactPhone: string | null
  contactEmail?: string | null
  website: string | null
  facebookUrl: string | null
  googleMapsUrl: string | null
  photoUrls: string[]
}

interface RegisterFormProps {
  categories: LookupOption[]
  amenities: LookupOption[]
  activities: LookupOption[]
  diningTags: LookupOption[]
  // Set when an already-logged-in manager is adding a new establishment to
  // their own account (app/manager/establishments/new), rather than a public
  // visitor applying for the first time. Locks the applicant identity to the
  // manager's own account — the approval step matches on this exact email,
  // reusing the existing manager user instead of creating a new one.
  managerContext?: { name: string; email: string; phone?: string | null }
  // Manager mode only: an already-verified permit from an approved
  // application that may be reused (Revision Report §7.4).
  /** Manager mode: verified permits from approved applications (Revision Report v2 §3.4). */
  verifiedPermits?: { applicationId: string; label: string; detail: string }[]
  /** Preselect the establishment type (e.g. from "+ Add Establishment ▾"). */
  initialType?: ApplicationEstablishmentType
  /** Manager mode: their existing establishments, to pre-fill the shared details from. */
  existingEstablishments?: SourceEstablishment[]
}

// Section order per establishment type — drives the numbered headers and the
// "Application Progress" list (Revision Report v2 §6.2).
const SECTION_ORDER: Record<ApplicationEstablishmentType, string[]> = {
  DESTINATION: ["Establishment Details", "Location", "Category & Amenities", "Entrance Fees & Operating Hours", "Contact & External Links", "Safety, Tips & Rules", "Your Details", "Photos", "Business Permit"],
  DINING: ["Establishment Details", "Location", "Recommended Meals & Dietary Tags", "Price Range, Hours & Wait Time", "Contact & Links", "Additional Details", "Menu Photos", "Your Details", "Photos", "Business Permit"],
  ACCOMMODATION: ["Establishment Details", "Location", "Contact & Links", "Room Accommodations", "Your Details", "Business Permit"],
}

// Small line under each step in the Application Progress list (concept)
const SECTION_HINTS: Record<string, string> = {
  "Establishment Details": "Basic information and amenities",
  Location: "Address and map location",
  "Contact & Links": "Phone, email, and online links",
  "Contact & External Links": "Phone, email, and online links",
  "Room Accommodations": "Room types and rates",
  "Your Details": "Manager account information",
  Photos: "Photos of your establishment",
  "Business Permit": "Upload required document",
}

const sectionId = (title: string) => `section-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`

function Section({
  n,
  title,
  required,
  description,
  children,
}: {
  n: number
  title: string
  required?: boolean
  description?: string
  children: React.ReactNode
}) {
  return (
    <section id={sectionId(title)} aria-label={title} className="scroll-mt-24 bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">{n}</span>
        <div>
          <h2 className="font-semibold text-stone-900">{title}{required && <span className="text-red-500"> *</span>}</h2>
          {description && <p className="text-xs text-stone-500 mt-0.5">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export function RegisterForm({ categories, amenities, activities, diningTags, managerContext, verifiedPermits = [], initialType, existingEstablishments = [] }: RegisterFormProps) {
  const hasVerifiedPermits = verifiedPermits.length > 0
  const [useExistingPermit, setUseExistingPermit] = useState(hasVerifiedPermits)
  const [permitApplicationId, setPermitApplicationId] = useState(verifiedPermits[0]?.applicationId ?? "")
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [isUploading, setIsUploading] = useState(false)
  const [permitFileName, setPermitFileName] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  // Same key when Submit is pressed again, so it's saved once (#155)
  const [submission, setSubmission] = useState(newSubmissionKey)
  const [rooms, setRooms] = useState<RoomRow[]>([EMPTY_ROOM])
  const [sourceId, setSourceId] = useState(existingEstablishments[0]?.id ?? "")
  const [filledFrom, setFilledFrom] = useState<string | null>(null)
  // Remounts the map so it centres on an auto-filled pin
  const [fillCount, setFillCount] = useState(0)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<EstablishmentApplicationFormValues>({
    resolver: zodResolver(establishmentApplicationSchema) as unknown as Resolver<EstablishmentApplicationFormValues>,
    defaultValues: {
      establishmentType: initialType ?? "DESTINATION",
      amenityIds: [],
      activityIds: [],
      tagIds: [],
      recommendedMeals: [],
      ...(hasVerifiedPermits && { businessPermitKey: "existing-permit" }),
      photoUrls: [],
      menuPhotoUrls: [],
      ...(managerContext && {
        applicantName: managerContext.name,
        applicantEmail: managerContext.email,
        applicantPhone: managerContext.phone ?? undefined,
      }),
    },
  })

  const establishmentType = watch("establishmentType")
  const businessPermitKey = watch("businessPermitKey")
  const photoUrls = watch("photoUrls") ?? []
  const menuPhotoUrls = watch("menuPhotoUrls") ?? []
  const selectedAmenityIds = watch("amenityIds") ?? []
  const selectedActivityIds = watch("activityIds") ?? []
  const selectedTagIds = watch("tagIds") ?? []
  const selectedMeals = watch("recommendedMeals") ?? []
  const lat = watch("lat")
  const lng = watch("lng")
  const isAccommodation = establishmentType === "ACCOMMODATION"
  const order = SECTION_ORDER[establishmentType]
  const n = (title: string) => order.indexOf(title) + 1
  const [nameValue, shortDescValue, descriptionValue, addressValue, barangayValue, applicantNameValue, applicantEmailValue] =
    watch(["name", "shortDesc", "description", "address", "barangay", "applicantName", "applicantEmail"])
  const contactValues = watch(["contactPhone", "contactEmail", "website", "facebookUrl", "googleMapsUrl"])
  const doneSections = new Set<string>([
    ...(nameValue && descriptionValue ? ["Establishment Details"] : []),
    ...(addressValue ? ["Location"] : []),
    ...(contactValues.some(Boolean) ? ["Contact & Links", "Contact & External Links"] : []),
    ...(filledRooms(rooms).length ? ["Room Accommodations"] : []),
    ...(applicantNameValue && applicantEmailValue ? ["Your Details"] : []),
    ...(photoUrls.length > 0 ? ["Photos"] : []),
    ...(businessPermitKey ? ["Business Permit"] : []),
  ])

  function toggleInArray(field: "amenityIds" | "activityIds" | "tagIds", id: string) {
    const current = watch(field) ?? []
    setValue(field, current.includes(id) ? current.filter((x) => x !== id) : [...current, id])
  }

  function toggleMeal(meal: "BREAKFAST" | "LUNCH" | "DINNER") {
    const current = watch("recommendedMeals") ?? []
    setValue(
      "recommendedMeals",
      current.includes(meal) ? current.filter((m) => m !== meal) : [...current, meal]
    )
  }

  function handleFileSelect(file: File | null) {
    if (!file) return
    setUploadError(null)
    setIsUploading(true)
    const fd = new FormData()
    fd.append("file", file)
    startTransition(async () => {
      const result = await uploadBusinessPermitAction(fd)
      setIsUploading(false)
      if (!result.success) {
        setUploadError(result.error)
        return
      }
      setValue("businessPermitKey", result.data.key, { shouldValidate: true })
      setPermitFileName(file.name)
    })
  }

  function clearPermit() {
    setValue("businessPermitKey", "", { shouldValidate: true })
    setPermitFileName(null)
  }

  async function onSubmit(data: EstablishmentApplicationFormValues) {
    const ok = await confirm({
      title: "Submit this application?",
      description: "The Naawan Tourism Office will review it. You can't edit it after submitting.",
      confirmLabel: "Submit Application",
    })
    if (!ok) return
    setSubmitError(null)
    startTransition(async () => {
      // The server-side schema is a discriminated union keyed on
      // establishmentType — it validates only the branch that matches, and
      // silently strips fields that belong to the other two types, so the
      // full form state can be sent as-is.
      if (data.establishmentType === "ACCOMMODATION") Object.assign(data, { rooms: filledRooms(rooms) })
      const result = managerContext
        ? await submitManagerApplicationAction(data, { existingPermitApplicationId: useExistingPermit ? permitApplicationId : null }, submission)
        : await submitApplicationAction(data as unknown as EstablishmentApplicationInput, submission)
      if (!result.success) {
        setSubmitError(result.error)
        return
      }
      setSubmission(newSubmissionKey())
      setSubmitted(true)
    })
  }

  // Copy the shared details of an existing establishment; every field stays editable
  // and only the type-specific sections are left to fill in.
  function autoFill() {
    const src = existingEstablishments.find((e) => e.id === sourceId)
    if (!src) return
    const opts = { shouldValidate: true, shouldDirty: true }
    const text = { name: src.name, shortDesc: src.shortDesc, description: src.description, address: src.address, barangay: src.barangay, contactPhone: src.contactPhone, contactEmail: src.contactEmail, website: src.website, facebookUrl: src.facebookUrl, googleMapsUrl: src.googleMapsUrl } as const
    for (const [field, value] of Object.entries(text)) if (value) setValue(field as keyof EstablishmentApplicationFormValues, value, opts)
    if (src.lat != null && src.lng != null) {
      setValue("lat", src.lat, opts)
      setValue("lng", src.lng, opts)
    }
    // Only photos already in our storage pass the application's photo check
    const storage = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`
    const photos = src.photoUrls.filter((u) => u.startsWith(storage)).slice(0, MAX_APPLICATION_PHOTOS)
    if (photos.length) setValue("photoUrls", photos, opts)
    setFilledFrom(src.name)
    setFillCount((c) => c + 1)
  }

  const err = (field: keyof EstablishmentApplicationFormValues) => errors[field]?.message as string | undefined

  const permitUploadZone = (
    permitFileName ? (
      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-5 w-5 text-emerald-600 shrink-0" />
          <span className="text-sm font-medium text-emerald-800 truncate">{permitFileName}</span>
        </div>
        <button type="button" onClick={clearPermit} className="shrink-0 text-emerald-700 hover:text-emerald-900">
          <X className="h-4 w-4" />
        </button>
      </div>
    ) : (
      <label
        htmlFor="permitInput"
        className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-200 hover:border-emerald-400 transition-colors cursor-pointer py-8"
      >
        {isUploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
        ) : (
          <Upload className="h-6 w-6 text-stone-400" />
        )}
        <span className="text-sm font-medium text-stone-600">
          {isUploading ? "Uploading…" : "Click to upload your business permit"}
        </span>
        <span className="text-xs text-stone-400">PDF, JPG, or PNG — max 10MB</span>
        <input
          id="permitInput"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="hidden"
          disabled={isUploading}
          onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
        />
      </label>
    )
  )

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center py-12 px-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 mb-5">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 mb-2">
          {managerContext ? "Submitted for Approval" : "Application Submitted"}
        </h2>
        <p className="text-sm text-stone-500 max-w-md mb-6">
          {managerContext
            ? "Thank you! The Naawan Tourism Office will review this application and business permit before it's added to your account. You'll see its status under My Establishments."
            : "Thank you! The Naawan Tourism Office will review your application and business permit, and may schedule an inspection before approving your listing. You'll receive an email once a decision is made."}
        </p>
        <Button
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={() => router.push(managerContext ? "/manager/establishments" : "/")}
        >
          {managerContext ? "Back to My Establishments" : "Return to Home"}
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6 items-start" noValidate>
      <div className="space-y-6 min-w-0">
      {submitError && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {submitError}
        </div>
      )}

      {/* Establishment Type */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">What are you registering?</h2>
        <Separator />
        <Controller
          name="establishmentType"
          control={control}
          render={({ field }) => (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {APPLICATION_ESTABLISHMENT_TYPES.map((type) => {
                const Icon = TYPE_ICONS[type]
                const selected = field.value === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => field.onChange(type)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all",
                      selected ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                    )}
                  >
                    <Icon className="h-6 w-6" />
                    <span className="text-sm font-semibold text-center">{APPLICATION_ESTABLISHMENT_TYPE_LABELS[type]}</span>
                  </button>
                )
              })}
            </div>
          )}
        />
      </div>

      {managerContext && existingEstablishments.length > 0 && (
        <section aria-label="Use Existing Establishment Information" className="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-6 space-y-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Copy className="h-4 w-4" /></span>
            <div>
              <h2 className="font-semibold text-stone-900">Use Existing Establishment Information</h2>
              <p className="text-xs text-stone-500 mt-0.5">Copy the name, address, map location, contact details and photos from one of your establishments. You can still edit everything, and you only fill in what&apos;s specific to this {APPLICATION_ESTABLISHMENT_TYPE_LABELS[establishmentType].toLowerCase()}.</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <select aria-label="Existing establishment" value={sourceId} onChange={(e) => setSourceId(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-stone-200 bg-white px-3 text-sm">
              {existingEstablishments.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.typeLabel})</option>)}
            </select>
            <Button type="button" onClick={autoFill} className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
              <Wand2 className="mr-1.5 h-4 w-4" />Auto-Fill
            </Button>
          </div>
          {filledFrom && (
            <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              Filled from {filledFrom}. Review the details below, change anything that differs, then complete the remaining fields.
            </p>
          )}
        </section>
      )}

      {/* Establishment Details (shared basics) */}
      <Section
        n={n("Establishment Details")}
        title="Establishment Details"
        description={isAccommodation ? "Tell us about your accommodation." : undefined}
      >
        <div className={cn("grid gap-4", isAccommodation && "sm:grid-cols-2")}>
          <div className="space-y-1.5">
            <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
            <Input id="name" placeholder={isAccommodation ? "e.g. Naawan Seaside Inn" : "e.g. Naawan Seaside Resort"} {...register("name")} />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
          </div>
          {isAccommodation && (
            <div className="space-y-1.5">
              <Label htmlFor="accommodationType">Accommodation Type <span className="text-red-500">*</span></Label>
              <select id="accommodationType" className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm" {...register("accommodationType")}>
                <option value="">Select a type…</option>
                {ACCOMMODATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              {err("accommodationType") && <p className="text-xs text-red-600">{err("accommodationType")}</p>}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description (optional)</Label>
          <Input id="shortDesc" placeholder="One line about your establishment" {...register("shortDesc")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
          <Textarea id="description" rows={4} placeholder={isAccommodation ? "Describe your accommodation, room types, amenities, and what makes it special." : "Describe what you offer, amenities, specialties, etc."} {...register("description")} />
          {err("description") && <p className="text-xs text-red-600">{err("description")}</p>}
        </div>

        {isAccommodation && (
          <>
            <div className="space-y-1.5">
              <Label>Featured Image &amp; Photos <span className="text-red-500">*</span></Label>
              <p className="text-xs text-stone-500">The first photo is your featured image. Add the exterior, rooms, pool, and other facilities.</p>
              <PhotoUploader
                id="photoInput"
                label="Photo"
                max={MAX_APPLICATION_PHOTOS}
                value={photoUrls}
                onChange={(urls) => setValue("photoUrls", urls, { shouldValidate: true })}
              />
              {errors.photoUrls && photoUrls.length === 0 && (
                <p className="text-xs text-red-600">{errors.photoUrls.message as string}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Amenities</Label>
              <p className="text-xs text-stone-500">Select the amenities available at your accommodation.</p>
              <ChipMultiSelect options={amenities} selectedIds={selectedAmenityIds} onToggle={(id) => toggleInArray("amenityIds", id)} />
            </div>
          </>
        )}
      </Section>

      {/* Location (shared) */}
      <Section n={n("Location")} title="Location" description="Set the exact location of your establishment.">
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
          </div>
          <InlineLocationPicker
            key={fillCount}
            lat={lat}
            lng={lng}
            onPick={(newLat, newLng, resolved) => {
              setValue("lat", newLat, { shouldValidate: true })
              setValue("lng", newLng, { shouldValidate: true })
              // Fill Address/Barangay from the pin; the applicant can still edit them.
              if (resolved.address) setValue("address", resolved.address, { shouldValidate: true })
              if (resolved.barangay) setValue("barangay", resolved.barangay, { shouldValidate: true })
            }}
          />
        </div>
      </Section>

      {/* Type-specific: Destination */}
      {establishmentType === "DESTINATION" && (
        <>
          <Section n={n("Category & Amenities")} title="Category & Amenities">
            {categories.length > 0 && (
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  className="flex h-10 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  {...register("categoryId")}
                  defaultValue=""
                >
                  <option value="">Select a category (optional)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Amenities</Label>
              <ChipMultiSelect
                options={amenities}
                selectedIds={selectedAmenityIds}
                onToggle={(id) => toggleInArray("amenityIds", id)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Things to Do</Label>
              <ChipMultiSelect
                options={activities}
                selectedIds={selectedActivityIds}
                onToggle={(id) => toggleInArray("activityIds", id)}
                selectedClassName="border-sky-500 bg-sky-50 text-sky-700"
              />
            </div>
          </Section>

          <Section n={n("Entrance Fees & Operating Hours")} title="Entrance Fees & Operating Hours">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="adultFee">Adult Fee (₱)</Label>
                <Input id="adultFee" type="number" step="any" min="0" placeholder="0 = Free"
                  {...register("adultFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="childFee">Child Fee (₱)</Label>
                <Input id="childFee" type="number" step="any" min="0" placeholder="0 = Free"
                  {...register("childFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seniorFee">Senior/PWD Fee (₱)</Label>
                <Input id="seniorFee" type="number" step="any" min="0" placeholder="0 = Free"
                  {...register("seniorFee", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Opens at</Label>
                <Controller name="openingTime" control={control} render={({ field }) => (
                  <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
                )} />
              </div>
              <div className="space-y-1.5">
                <Label>Closes at</Label>
                <Controller name="closingTime" control={control} render={({ field }) => (
                  <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
                )} />
              </div>
            </div>
          </Section>

          <Section n={n("Contact & External Links")} title="Contact & External Links">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contactPhone">Phone Number</Label>
                <Input id="contactPhone" placeholder="+63 9XX XXX XXXX" {...register("contactPhone")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contactEmail">Email</Label>
                <Input id="contactEmail" type="email" placeholder="info@example.com" {...register("contactEmail")} />
                {err("contactEmail") && <p className="text-xs text-red-600">{err("contactEmail")}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="website">Website URL</Label>
              <Input id="website" placeholder="https://..." {...register("website")} />
              {err("website") && <p className="text-xs text-red-600">{err("website")}</p>}
            </div>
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
          </Section>

          <Section n={n("Safety, Tips & Rules")} title="Safety, Tips & Rules">
            <div className="space-y-1.5">
              <Label htmlFor="safetyNotes">Safety Notes</Label>
              <Textarea id="safetyNotes" rows={3} placeholder="Important safety information for visitors…" {...register("safetyNotes")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="travelTips">Travel Tips</Label>
              <Textarea id="travelTips" rows={3} placeholder="Tips for getting there, best time to visit, what to bring…" {...register("travelTips")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rulesAndRegulations">Rules &amp; Regulations</Label>
              <Textarea id="rulesAndRegulations" rows={3} placeholder="Visitor rules, prohibited items, conduct guidelines…" {...register("rulesAndRegulations")} />
            </div>
          </Section>
        </>
      )}

      {/* Type-specific: Dining */}
      {establishmentType === "DINING" && (
        <>
          <Section n={n("Recommended Meals & Dietary Tags")} title="Recommended Meals & Dietary Tags">
            <div className="space-y-1.5">
              <Label>Recommended For</Label>
              <div className="flex flex-wrap gap-2">
                {APPLICATION_DINING_MEALS.map((meal) => {
                  const checked = selectedMeals.includes(meal)
                  return (
                    <button
                      key={meal}
                      type="button"
                      onClick={() => toggleMeal(meal)}
                      className={cn(
                        "rounded-xl border px-4 py-2 text-sm font-medium transition-colors",
                        checked ? "bg-emerald-600 border-emerald-600 text-white" : "bg-white border-stone-200 text-stone-600 hover:border-emerald-300"
                      )}
                    >
                      {APPLICATION_DINING_MEAL_LABELS[meal]}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Food-Type / Dietary Tags</Label>
              <ChipMultiSelect
                options={diningTags}
                selectedIds={selectedTagIds}
                onToggle={(id) => toggleInArray("tagIds", id)}
                selectedClassName="border-amber-500 bg-amber-50 text-amber-700"
                emptyLabel="No dietary tags set up yet."
              />
            </div>
          </Section>

          <Section n={n("Price Range, Hours & Wait Time")} title="Price Range, Hours & Wait Time">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="priceMin">Min Price (₱, per person)</Label>
                <Input id="priceMin" type="number" min={0} placeholder="e.g. 165"
                  {...register("priceMin", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="priceMax">Max Price (₱, per person)</Label>
                <Input id="priceMax" type="number" min={0} placeholder="e.g. 330"
                  {...register("priceMax", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
                {err("priceMax") && <p className="text-xs text-red-600">{err("priceMax")}</p>}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Opens at</Label>
                <Controller name="openingTime" control={control} render={({ field }) => (
                  <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
                )} />
              </div>
              <div className="space-y-1.5">
                <Label>Closes at</Label>
                <Controller name="closingTime" control={control} render={({ field }) => (
                  <TimePicker value={field.value ?? undefined} onChange={(v) => field.onChange(v ?? "")} />
                )} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="avgWaitMinutes">Avg. Wait (minutes)</Label>
                <Input id="avgWaitMinutes" type="number" min={0} placeholder="e.g. 15"
                  {...register("avgWaitMinutes", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })} />
              </div>
            </div>
          </Section>

          <Section n={n("Contact & Links")} title="Contact & Links">
            <div className="space-y-1.5">
              <Label htmlFor="contactPhone">Phone Number</Label>
              <Input id="contactPhone" placeholder="+63 9XX XXX XXXX" {...register("contactPhone")} />
            </div>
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
          </Section>

          <Section n={n("Additional Details")} title="Additional Details">
            <div className="space-y-1.5">
              <Label htmlFor="specialties">Specialties / Popular Dishes</Label>
              <Textarea id="specialties" rows={3} placeholder="e.g. Grilled Tuna, Kinilaw, Inato…" {...register("specialties")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" rows={3} placeholder="Any other useful info (seating, parking, etc.)…" {...register("notes")} />
            </div>
          </Section>

          <Section n={n("Menu Photos")} title="Menu Photos" description="Photos of your menu or price list, shown on your dining page.">
            <PhotoUploader
              id="menuPhotoInput"
              label="Menu photo"
              max={MAX_APPLICATION_PHOTOS}
              value={menuPhotoUrls}
              onChange={(urls) => setValue("menuPhotoUrls", urls, { shouldValidate: true })}
            />
          </Section>
        </>
      )}

      {/* Type-specific: Accommodation */}
      {establishmentType === "ACCOMMODATION" && (
        <>
          <Section n={n("Contact & Links")} title="Contact & Links" description="Provide contact information and online links.">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contactPhone">Phone Number</Label>
                <Input id="contactPhone" placeholder="e.g. 0927-699-3634" {...register("contactPhone")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contactEmail">Email</Label>
                <Input id="contactEmail" type="email" placeholder="info@example.com" {...register("contactEmail")} />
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
          </Section>
        </>
      )}

      {isAccommodation && (
        <Section n={n("Room Accommodations")} title="Room Accommodations" description="Add the room types and individual rooms available at your accommodation.">
          <RoomRowsEditor rows={rooms} onChange={setRooms} />
        </Section>
      )}

      {/* Applicant Details */}
      <Section
        n={n("Your Details")}
        title="Your Details"
        description={
          managerContext
            ? "This establishment will be added to your existing manager account — no new account or login is created."
            : "If approved, a manager account will be created using this email so you can manage your listing."
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="applicantName">Your Name <span className="text-red-500">*</span></Label>
          <Input id="applicantName" readOnly={!!managerContext} className={managerContext ? "bg-stone-50" : undefined} {...register("applicantName")} />
          {err("applicantName") && <p className="text-xs text-red-600">{err("applicantName")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="applicantEmail">Email <span className="text-red-500">*</span></Label>
          <Input id="applicantEmail" type="email" readOnly={!!managerContext} className={managerContext ? "bg-stone-50" : undefined} {...register("applicantEmail")} />
          {err("applicantEmail") && <p className="text-xs text-red-600">{err("applicantEmail")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="applicantPhone">Phone</Label>
          <Input id="applicantPhone" readOnly={!!managerContext} className={managerContext ? "bg-stone-50" : undefined} {...register("applicantPhone")} />
        </div>
        </div>
      </Section>

      {/* Establishment photos (accommodation: inside Establishment Details) */}
      {!isAccommodation && <Section
        n={n("Photos")}
        title="Photos"
        required
        description="Clear photos of your establishment (outside, inside, facilities). They appear on your public listing once approved."
      >
        <PhotoUploader
          id="photoInput"
          label="Photo"
          max={MAX_APPLICATION_PHOTOS}
          value={photoUrls}
          onChange={(urls) => setValue("photoUrls", urls, { shouldValidate: true })}
        />
        {errors.photoUrls && photoUrls.length === 0 && (
          <p className="text-xs text-red-600">{errors.photoUrls.message as string}</p>
        )}
      </Section>}

      {/* Business Permit Upload */}
      <Section
        n={n("Business Permit")}
        title="Business Permit"
        required
        description="Upload a copy of your valid business permit (PDF, JPG, or PNG). This document is only accessible to authorized Tourism Office personnel and is required before your application can be reviewed."
      >
        {uploadError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{uploadError}</p>
        )}

        {hasVerifiedPermits ? (
          // Existing manager: use a verified permit OR upload a different one (Revision Report v3 §7.1)
          <div className="space-y-3" role="radiogroup" aria-label="Business permit option">
            <div className={cn("rounded-2xl border-2 transition-colors", useExistingPermit ? "border-emerald-500 bg-emerald-50/40" : "border-stone-200")}>
              <label className="flex cursor-pointer items-start gap-3 p-4">
                <input type="radio" name="permitOption" checked={useExistingPermit} className="mt-1 h-4 w-4 accent-emerald-600"
                  onChange={() => { setUseExistingPermit(true); setValue("businessPermitKey", "existing-permit", { shouldValidate: false }); setPermitFileName(null) }} />
                <FileText className="h-7 w-7 shrink-0 text-stone-700" />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">Use Existing Business Permit</span>
                  <span className="block text-xs text-stone-500">Select from your already verified business permit(s).</span>
                </span>
              </label>
              {useExistingPermit && (
                <div className="space-y-2 px-4 pb-4 sm:pl-[4.25rem]">
                  <Label htmlFor="verifiedPermit">Select Business Permit <span className="text-red-500">*</span></Label>
                  <select id="verifiedPermit" value={permitApplicationId} onChange={(e) => setPermitApplicationId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm">
                    {verifiedPermits.map((p) => <option key={p.applicationId} value={p.applicationId}>{p.label}</option>)}
                  </select>
                  <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    This permit was verified and approved by the Tourism Office.
                    <span className="text-emerald-700/80">{verifiedPermits.find((p) => p.applicationId === permitApplicationId)?.detail}</span>
                  </p>
                </div>
              )}
            </div>
            <div className={cn("rounded-2xl border-2 transition-colors", !useExistingPermit ? "border-emerald-500 bg-emerald-50/40" : "border-stone-200")}>
              <label className="flex cursor-pointer items-start gap-3 p-4">
                <input type="radio" name="permitOption" checked={!useExistingPermit} className="mt-1 h-4 w-4 accent-emerald-600"
                  onChange={() => { setUseExistingPermit(false); setValue("businessPermitKey", "", { shouldValidate: false }) }} />
                <Upload className="h-7 w-7 shrink-0 text-stone-700" />
                <span>
                  <span className="block text-sm font-semibold text-stone-900">Upload Different Business Permit</span>
                  <span className="block text-xs text-stone-500">Upload a new business permit if this establishment is not covered by your existing permit.</span>
                </span>
              </label>
              {!useExistingPermit && <div className="px-4 pb-4">{permitUploadZone}</div>}
            </div>
            <p className="text-xs text-stone-500">The Tourism Office still reviews this establishment (Pending Approval) before it&apos;s added to your account.</p>
          </div>
        ) : (
          // New applicant (public Register): upload only
          <>
            {permitUploadZone}
            <p className="flex items-start gap-2 rounded-xl bg-sky-50 px-4 py-3 text-xs text-sky-900">
              <Info className="h-4 w-4 shrink-0 text-sky-600" />
              Your business permit will be reviewed by the Tourism Office. You will be notified once your application is approved or rejected.
            </p>
          </>
        )}
        {errors.businessPermitKey && !businessPermitKey && (
          <p className="text-xs text-red-600">{errors.businessPermitKey.message as string}</p>
        )}
      </Section>

      <Button
        type="submit"
        disabled={isPending || isUploading}
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base font-semibold"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Submitting…
          </>
        ) : (
          "Submit Application"
        )}
      </Button>
      </div>

      {/* Application Progress + Preview (Revision Report v2 §6.2) */}
      {/* Above the form on phones and tablets, beside it on desktop (#175) */}
      <aside className="order-first lg:order-none space-y-4 lg:sticky lg:top-24">
        <nav aria-label="Application progress" className="bg-white rounded-2xl border border-stone-200 p-4">
          <p className="text-sm font-semibold text-stone-900 mb-3">Application Progress</p>
          <ol className="space-y-1">
            {order.map((title, i) => {
              const done = doneSections.has(title)
              return (
                <li key={title}>
                  <a href={`#${sectionId(title)}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-stone-50">
                    <span className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                      done ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300 text-stone-500"
                    )}>
                      {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </span>
                    <span>
                      <span className={cn("block text-sm", done ? "font-semibold text-stone-900" : "font-medium text-stone-700")}>{title}</span>
                      {SECTION_HINTS[title] && <span className="block text-[11px] text-stone-400">{SECTION_HINTS[title]}</span>}
                    </span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>

        <section className="bg-white rounded-2xl border border-stone-200 overflow-hidden" aria-label="Preview">
          <p className="px-4 pt-3 text-sm font-semibold text-stone-900">Preview</p>
          <p className="px-4 pb-3 text-[11px] text-stone-400">How your listing will appear to tourists.</p>
          <div className="relative h-36 bg-stone-100">
            {photoUrls[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded photo URL from storage
              <img src={photoUrls[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-[11px] text-stone-400">No image uploaded yet</div>
            )}
          </div>
          <div className="p-4 space-y-2">
            <p className="font-bold text-stone-900 leading-tight">{nameValue || `${APPLICATION_ESTABLISHMENT_TYPE_LABELS[establishmentType]} Name`}</p>
            <p className="flex items-center gap-1 text-xs text-stone-500">
              <MapPin className="h-3 w-3 text-emerald-600" />{barangayValue ? `${barangayValue}, ` : "Barangay, "}Naawan, Misamis Oriental
            </p>
            <p className="text-xs text-stone-500 line-clamp-3">{shortDescValue || "A short description will appear here once you fill in the details."}</p>
            {selectedAmenityIds.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {amenities.filter((a) => selectedAmenityIds.includes(a.id)).map((a) => (
                  <span key={a.id} className="rounded-md border border-stone-200 px-1.5 py-0.5 text-[10px] text-stone-600">{a.name}</span>
                ))}
              </div>
            )}
          </div>
        </section>
      </aside>
    </form>
  )
}
