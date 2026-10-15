"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ImagePlus, Loader2, X, AlertCircle } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { activityIcon } from "@/lib/constants/activity-icons"
import { addOfferingAction, updateOfferingAction, uploadOfferingPhotoAction } from "@/app/manager/activities/actions"

export interface OfficialActivity {
  id: string
  name: string
  icon: string | null
  description: string | null
}

interface OfferingDialogProps {
  open: boolean
  onClose: () => void
  spotId: string
  spotName: string
  /** Official activities this spot doesn't offer yet (add mode). */
  available: OfficialActivity[]
  /** Edit mode: the offering being changed. */
  editing?: { id: string; activity: OfficialActivity; photoUrl: string | null; description: string | null; isActive: boolean } | null
}

/** "+ Add Activity Offered" / Edit panel (Revision Report §17.3). */
export function OfferingDialog({ open, onClose, spotId, spotName, available, editing }: OfferingDialogProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [activityId, setActivityId] = useState(editing?.activity.id ?? "")
  const [photoUrl, setPhotoUrl] = useState<string | null>(editing?.photoUrl ?? null)
  const [description, setDescription] = useState(editing?.description ?? "")
  const [isActive, setIsActive] = useState(editing?.isActive ?? true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const chosen = editing?.activity ?? available.find((a) => a.id === activityId)

  async function upload(file: File | undefined) {
    if (!file) return
    setError(null)
    setUploading(true)
    const fd = new FormData()
    fd.append("image", file)
    const r = await uploadOfferingPhotoAction(fd)
    setUploading(false)
    if (r.success) setPhotoUrl(r.data.url)
    else setError(r.error)
  }

  function save() {
    setError(null)
    startTransition(async () => {
      const payload = { activityId, photoUrl, description: description || null, isActive }
      const r = editing ? await updateOfferingAction(editing.id, payload) : await addOfferingAction(spotId, payload)
      if (!r.success) {
        setError(r.error)
        return
      }
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.activity.name}` : "Add Activity Offered"}</DialogTitle>
          <DialogDescription>
            {editing ? `How ${editing.activity.name} looks at ${spotName}.` : `Choose an official activity that ${spotName} offers, then add your own photo and description.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>
          )}

          {!editing && (
            <div className="space-y-1.5">
              <Label>Activity <span className="text-red-500">*</span></Label>
              {available.length === 0 ? (
                <p className="text-sm text-stone-500">Your spot already offers every official activity.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Official activity">
                  {available.map((a) => {
                    const Icon = activityIcon(a.icon)
                    return (
                      <button key={a.id} type="button" role="radio" aria-checked={activityId === a.id} onClick={() => setActivityId(a.id)}
                        className={cn("flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm transition-colors",
                          activityId === a.id ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-stone-200 hover:border-emerald-200")}>
                        <Icon className="h-4 w-4 shrink-0" />{a.name}
                      </button>
                    )
                  })}
                </div>
              )}
              <p className="text-xs text-stone-400">Only the Tourism Office can add new activity types.</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Photo at your spot</Label>
            {photoUrl ? (
              <div className="relative h-36 w-full overflow-hidden rounded-xl border border-stone-200">
                <Image src={photoUrl} alt={`${chosen?.name ?? "Activity"} at ${spotName}`} fill sizes="480px" className="object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPhotoUrl(null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"><X className="h-3.5 w-3.5" /></button>
              </div>
            ) : (
              <label htmlFor="offeringPhoto" className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                <span className="text-xs font-medium">{uploading ? "Uploading…" : "Upload an actual photo (e.g. your swimming area)"}</span>
                <input id="offeringPhoto" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => void upload(e.target.files?.[0])} />
              </label>
            )}
            <p className="text-xs text-stone-400">Without a photo, the activity&apos;s general cover is shown.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="offeringDescription">Description</Label>
            <Textarea id="offeringDescription" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder={chosen?.description ?? "What visitors can do here"} />
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm">
            <input id="offeringActive" type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4" />
            <span><span className="font-medium text-stone-900">Active</span> — shown on your destination page and the public activity page</span>
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={isPending}>Cancel</Button>
            <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={save} disabled={isPending || uploading || (!editing && !activityId)}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Save Changes" : "Add Activity"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
