"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Plus, Pencil, Loader2, Megaphone, ToggleLeft, ToggleRight, Trash2, Upload, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EmptyState } from "@/components/shared/empty-state"
import type { Resolver } from "react-hook-form"
import {
  activityAdvertisementSchema,
  type ActivityAdvertisementInput,
} from "@/lib/validations/activity-advertisement.schema"
import {
  createActivityAdvertisementAction,
  updateActivityAdvertisementAction,
  toggleActivityAdvertisementAction,
  deleteActivityAdvertisementAction,
  uploadEventAdImageAction,
} from "@/app/admin/(protected)/events-ads/actions"
import { formatDate } from "@/lib/utils/format"
import { useConfirm } from "@/components/shared/confirm-dialog"

interface Ad {
  id: string
  activityId: string
  activity: { id: string; name: string }
  imageUrl: string
  title: string
  description: string | null
  startAt: Date | string
  endAt: Date | string
  isActive: boolean
}

interface ActivityAdManagerProps {
  ads: Ad[]
  activities: { id: string; name: string }[]
}

function toDatetimeLocal(d: Date | string) {
  const date = new Date(d)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function isCurrentlyLive(ad: Ad) {
  const now = new Date()
  return ad.isActive && new Date(ad.startAt) <= now && new Date(ad.endAt) >= now
}

export function ActivityAdManager({ ads, activities }: ActivityAdManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editAd, setEditAd] = useState<Ad | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ActivityAdvertisementInput>({
    resolver: zodResolver(activityAdvertisementSchema) as unknown as Resolver<ActivityAdvertisementInput>,
    defaultValues: { isActive: true },
  })

  const imageUrl = watch("imageUrl")

  async function uploadImage(file: File | undefined) {
    if (!file) return
    setServerError(null)
    setUploading(true)
    const fd = new FormData()
    fd.append("image", file)
    const result = await uploadEventAdImageAction(fd)
    setUploading(false)
    if (!result.success) {
      setServerError(result.error)
      return
    }
    setValue("imageUrl", result.data.url, { shouldValidate: true })
  }

  function openCreate() {
    setEditAd(null)
    reset({
      activityId: activities[0]?.id ?? "",
      imageUrl: "",
      title: "",
      description: "",
      startAt: toDatetimeLocal(new Date()),
      endAt: toDatetimeLocal(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
      isActive: true,
    })
    setServerError(null)
    setDialogOpen(true)
  }

  function openEdit(ad: Ad) {
    setEditAd(ad)
    reset({
      activityId: ad.activityId,
      imageUrl: ad.imageUrl,
      title: ad.title,
      description: ad.description ?? "",
      startAt: toDatetimeLocal(ad.startAt),
      endAt: toDatetimeLocal(ad.endAt),
      isActive: ad.isActive,
    })
    setServerError(null)
    setDialogOpen(true)
  }

  function onSubmit(data: ActivityAdvertisementInput) {
    setServerError(null)
    // The <input type="datetime-local"> value is a naive, timezone-less
    // string ("2026-10-05T06:33"). Parsed here in the browser, `new Date()`
    // correctly treats it as the admin's local wall-clock time; converting
    // to an ISO string now (with a "Z"/offset) makes it unambiguous by the
    // time it reaches the server, which may run in a different timezone.
    const payload = {
      ...data,
      startAt: new Date(data.startAt).toISOString(),
      endAt: new Date(data.endAt).toISOString(),
    }
    startTransition(async () => {
      const result = editAd
        ? await updateActivityAdvertisementAction(editAd.id, payload)
        : await createActivityAdvertisementAction(payload)
      if (!result.success) {
        setServerError(result.error)
        return
      }
      setDialogOpen(false)
      router.refresh()
    })
  }

  function toggleActive(ad: Ad) {
    startTransition(async () => {
      await toggleActivityAdvertisementAction(ad.id, !ad.isActive)
      router.refresh()
    })
  }

  async function handleDelete(ad: Ad) {
    if (!(await confirm({ title: `Delete "${ad.title}"?`, description: "The event ad and its image are removed.", confirmLabel: "Delete Event Ad", tone: "danger" }))) return
    startTransition(async () => {
      await deleteActivityAdvertisementAction(ad.id)
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-stone-900">Events Ads</h2>
        <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={openCreate} disabled={activities.length === 0}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Event Ad
        </Button>
      </div>

      {ads.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No events ads yet"
          description="Create a scheduled event ad with an uploaded poster."
          actionLabel="Add Event Ad"
          onAction={openCreate}
          className="py-10"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ads.map((ad) => (
            <div key={ad.id} className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ad.imageUrl} alt={ad.title} className="h-32 w-full object-cover bg-stone-100" />
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-stone-900 text-sm">{ad.title}</p>
                    <p className="text-xs text-stone-500">{ad.activity.name}</p>
                  </div>
                  {isCurrentlyLive(ad) ? (
                    <Badge className="rounded-full text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200" variant="outline">Live</Badge>
                  ) : (
                    <Badge className="rounded-full text-[10px] bg-stone-100 text-stone-500" variant="outline">
                      {ad.isActive ? "Scheduled" : "Inactive"}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-stone-400">
                  {formatDate(new Date(ad.startAt))} – {formatDate(new Date(ad.endAt))}
                </p>
                <div className="flex items-center gap-1 pt-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(ad)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleActive(ad)} disabled={isPending}>
                    {ad.isActive ? <ToggleRight className="h-3.5 w-3.5 text-emerald-600" /> : <ToggleLeft className="h-3.5 w-3.5 text-stone-400" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600 hover:bg-red-50" onClick={() => handleDelete(ad)} disabled={isPending}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editAd ? "Edit" : "Add"} Event Advertisement</DialogTitle>
          </DialogHeader>

          {serverError && <p className="text-sm text-red-600">{serverError}</p>}

          <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <Label>Event / Activity</Label>
              <Controller
                name="activityId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger><SelectValue placeholder="Select activity" /></SelectTrigger>
                    <SelectContent>
                      {activities.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.activityId && <p className="text-xs text-red-600">{errors.activityId.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ad-title">Title</Label>
              <Input id="ad-title" {...register("title")} />
              {errors.title && <p className="text-xs text-red-600">{errors.title.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ad-image">Event Image</Label>
              <input type="hidden" {...register("imageUrl")} />
              {imageUrl ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploaded poster preview */}
                  <img src={imageUrl} alt="Event image preview" className="h-40 w-full rounded-xl border border-stone-200 object-cover bg-stone-100" />
                  <div className="flex gap-2">
                    <label htmlFor="ad-image" className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                      {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}Replace Image
                    </label>
                    <button type="button" onClick={() => setValue("imageUrl", "", { shouldValidate: true })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" />Remove Image
                    </button>
                  </div>
                </div>
              ) : (
                <label htmlFor="ad-image" className="flex h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                  <span className="text-sm font-medium">{uploading ? "Uploading…" : "Upload Image"}</span>
                  <span className="text-xs text-stone-400">JPG, PNG or WebP</span>
                </label>
              )}
              <input id="ad-image" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading}
                onChange={(e) => { void uploadImage(e.target.files?.[0]); e.target.value = "" }} />
              {errors.imageUrl && <p className="text-xs text-red-600">{errors.imageUrl.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ad-desc">Description</Label>
              <Textarea id="ad-desc" rows={2} {...register("description")} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ad-start">Start</Label>
                <Input id="ad-start" type="datetime-local" {...register("startAt")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ad-end">End</Label>
                <Input id="ad-end" type="datetime-local" {...register("endAt")} />
                {errors.endAt && <p className="text-xs text-red-600">{errors.endAt.message}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input id="ad-active" type="checkbox" {...register("isActive")} className="h-4 w-4 rounded" />
              <Label htmlFor="ad-active" className="cursor-pointer">Active</Label>
            </div>

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setDialogOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || uploading} className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
