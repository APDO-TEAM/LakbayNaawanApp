"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2, ImagePlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { ACTIVITY_ICONS } from "@/lib/constants/activity-icons"
import { activityListingSchema, type ActivityListingInput } from "@/lib/validations/activity.schema"
import {
  createActivityListingAction,
  updateActivityListingAction,
  uploadActivityCoverAction,
} from "@/app/admin/(protected)/activities/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

interface ActivityListingFormProps {
  mode: "create" | "edit"
  activityId?: string
  defaultValues?: Partial<ActivityListingInput>
}

/**
 * Official activity created by the Tourism Admin (Revision Report §17.1):
 * name, icon, cover photo, description and status only. Destinations offer it
 * from the manager panel ("Activities Offered").
 */
export function ActivityListingForm({ mode, activityId, defaultValues }: ActivityListingFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [uploading, setUploading] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const { register, handleSubmit, watch, setValue, formState: { errors, isDirty } } = useForm({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? activityListingSchema : activityListingSchema.partial()) as any,
    defaultValues: { isActive: true, icon: "other", ...defaultValues },
  })

  const confirm = useConfirm()
  // Leaving with unsaved changes asks first (Revision Report v3 §1.2)
  async function cancelEdit(to: string) {
    if (isDirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push(to)
  }
  const icon = watch("icon")
  const coverImage = watch("coverImage")

  async function handleCover(file: File | undefined) {
    if (!file) return
    setErrorMsg(null)
    setUploading(true)
    const fd = new FormData()
    fd.append("image", file)
    const result = await uploadActivityCoverAction(fd)
    setUploading(false)
    if (!result.success) setErrorMsg(result.error)
    else setValue("coverImage", result.data.url)
  }

  function onSubmit(data: ActivityListingInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create" ? await createActivityListingAction(data) : await updateActivityListingAction(activityId!, data)
      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg(mode === "create" ? "Category created!" : "Changes saved.")
      if (mode === "create") setTimeout(() => router.push("/admin/activities"), 1200)
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-6" noValidate>
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />{successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />{errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Official Activity</h2>
        <p className="text-xs text-stone-500 -mt-2">
          Destinations choose this activity from their manager panel and add their own photo and description.
        </p>
        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="name">Category Name <span className="text-red-500">*</span></Label>
          <Input id="name" placeholder="e.g. Swimming" {...register("name")} />
          {errors.name && <p className="text-xs text-red-600">{errors.name.message as string}</p>}
        </div>

        <div className="space-y-1.5">
          <Label>Icon</Label>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2" role="radiogroup" aria-label="Activity icon">
            {Object.entries(ACTIVITY_ICONS).map(([key, { label, icon: Icon }]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={icon === key}
                aria-label={label}
                title={label}
                onClick={() => setValue("icon", key)}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-xl border-2 transition-colors",
                  icon === key ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-200 text-stone-500 hover:border-emerald-200"
                )}
              >
                <Icon className="h-5 w-5" />
              </button>
            ))}
          </div>
        </div>

        {mode === "create" && (
          <div className="space-y-1.5">
            <Label>Cover Photo</Label>
            {coverImage ? (
              <div className="relative h-40 w-full max-w-sm overflow-hidden rounded-xl border border-stone-200">
                <Image src={coverImage} alt="Activity cover" fill sizes="384px" className="object-cover" />
                <button type="button" aria-label="Remove cover photo" onClick={() => setValue("coverImage", null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label htmlFor="coverInput" className="flex h-32 max-w-sm cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                <span className="text-xs font-medium">{uploading ? "Uploading…" : "Upload a general photo of this activity"}</span>
                <input id="coverInput" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => void handleCover(e.target.files?.[0])} />
              </label>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={3} placeholder="e.g. Swimming and enjoying water areas such as pools, waterfalls, and beaches." {...register("description")} />
        </div>

        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input id="isActive" type="checkbox" className="h-4 w-4 rounded border-stone-300 text-emerald-600" {...register("isActive")} />
          <div>
            <label htmlFor="isActive" className="text-sm font-medium text-stone-900 cursor-pointer">Active</label>
            <p className="text-xs text-stone-500">Inactive activities can&apos;t be picked by managers and are hidden from the public pages and itinerary suggestions.</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button type="button" variant="outline" className="rounded-xl" onClick={() => cancelEdit("/admin/activities")} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || uploading} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]">
          {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : mode === "create" ? "Create Category" : "Save Changes"}
        </Button>
      </div>
    </form>
  )
}
