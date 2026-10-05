"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller, type Resolver } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  Loader2, AlertCircle, CheckCircle2, Upload, FileText,
  MapPin, UtensilsCrossed, Hotel, X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import {
  establishmentApplicationSchema,
  type EstablishmentApplicationInput,
  APPLICATION_ESTABLISHMENT_TYPES,
  APPLICATION_ESTABLISHMENT_TYPE_LABELS,
} from "@/lib/validations/establishment-application.schema"
import { uploadBusinessPermitAction, submitApplicationAction } from "@/app/(public)/register/actions"

const TYPE_ICONS = {
  DESTINATION: MapPin,
  DINING: UtensilsCrossed,
  ACCOMMODATION: Hotel,
} as const

export function RegisterForm() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isUploading, setIsUploading] = useState(false)
  const [permitFileName, setPermitFileName] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<EstablishmentApplicationInput>({
    resolver: zodResolver(establishmentApplicationSchema) as unknown as Resolver<EstablishmentApplicationInput>,
    defaultValues: { establishmentType: "DESTINATION" },
  })

  const establishmentType = watch("establishmentType")
  const businessPermitKey = watch("businessPermitKey")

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

  function onSubmit(data: EstablishmentApplicationInput) {
    setSubmitError(null)
    startTransition(async () => {
      const result = await submitApplicationAction(data)
      if (!result.success) {
        setSubmitError(result.error)
        return
      }
      setSubmitted(true)
    })
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center text-center py-12 px-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 mb-5">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 mb-2">Application Submitted</h2>
        <p className="text-sm text-stone-500 max-w-md mb-6">
          Thank you! The Naawan Tourism Office will review your application and business permit, and may
          schedule an inspection before approving your listing. You&apos;ll receive an email once a decision is made.
        </p>
        <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => router.push("/")}>
          Return to Home
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-6" noValidate>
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

      {/* Establishment Details */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Establishment Details</h2>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
          <Input id="name" placeholder="e.g. Naawan Seaside Resort" {...register("name")} />
          {errors.name && <p className="text-xs text-red-600">{errors.name.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="shortDesc">Short Description (optional)</Label>
          <Input id="shortDesc" placeholder="One line about your establishment" {...register("shortDesc")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description <span className="text-red-500">*</span></Label>
          <Textarea id="description" rows={4} placeholder="Describe what you offer, amenities, specialties, etc." {...register("description")} />
          {errors.description && <p className="text-xs text-red-600">{errors.description.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="address">Address <span className="text-red-500">*</span></Label>
          <Input id="address" placeholder="Full address" {...register("address")} />
          {errors.address && <p className="text-xs text-red-600">{errors.address.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="barangay">Barangay</Label>
          <Input id="barangay" placeholder="e.g. Poblacion" {...register("barangay")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contactPhone">Contact Phone</Label>
          <Input id="contactPhone" placeholder="+63 9XX XXX XXXX" {...register("contactPhone")} />
        </div>
      </div>

      {/* Applicant Details */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Your Details</h2>
        <p className="text-xs text-stone-500 -mt-2">
          If approved, a manager account will be created using this email so you can manage your listing.
        </p>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="applicantName">Your Name <span className="text-red-500">*</span></Label>
          <Input id="applicantName" {...register("applicantName")} />
          {errors.applicantName && <p className="text-xs text-red-600">{errors.applicantName.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="applicantEmail">Email <span className="text-red-500">*</span></Label>
          <Input id="applicantEmail" type="email" {...register("applicantEmail")} />
          {errors.applicantEmail && <p className="text-xs text-red-600">{errors.applicantEmail.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="applicantPhone">Phone</Label>
          <Input id="applicantPhone" {...register("applicantPhone")} />
        </div>
      </div>

      {/* Business Permit Upload */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Business Permit <span className="text-red-500">*</span></h2>
        <p className="text-xs text-stone-500 -mt-2">
          Upload a copy of your valid business permit (PDF, JPG, or PNG). This document is only accessible to
          authorized Tourism Office personnel and is required before your application can be reviewed.
        </p>
        <Separator />

        {uploadError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{uploadError}</p>
        )}

        {permitFileName ? (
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
        )}
        {errors.businessPermitKey && !businessPermitKey && (
          <p className="text-xs text-red-600">{errors.businessPermitKey.message as string}</p>
        )}
      </div>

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
    </form>
  )
}
