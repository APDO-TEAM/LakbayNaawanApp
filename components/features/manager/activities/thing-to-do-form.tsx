"use client"

import { useState, useTransition } from "react"
import Image from "@/components/shared/safe-image"
import { useRouter } from "next/navigation"
import { AlertCircle, Loader2, Plus, Send, X } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { MAX_OFFERING_PHOTOS, OFFERING_LIMITS } from "@/lib/validations/activity-offering.schema"
import { addThingToDoAction, updateThingToDoAction, uploadOfferingPhotoAction } from "@/app/manager/(protected)/activities/actions"
import type { ThingToDoRow } from "@/components/features/things-to-do/thing-to-do-details"
import { toast } from "@/components/shared/toast"

type Values = { name: string; photoUrls: string[]; description: string; accessInfo: string; bestTimeToVisit: string; visitorTips: string }
type TextKey = keyof typeof OFFERING_LIMITS

/** Add / Edit Activity (#246): six fields; submitting always sends it to the Admin for approval. */
export function ThingToDoForm({ spotId, spotName, editing, onClose }: { spotId: string; spotName: string; editing: ThingToDoRow | null; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [v, setV] = useState<Values>({
    name: editing?.name ?? "", photoUrls: editing?.photoUrls ?? [], description: editing?.description ?? "",
    accessInfo: editing?.accessInfo ?? "", bestTimeToVisit: editing?.bestTimeToVisit ?? "", visitorTips: editing?.visitorTips ?? "",
  })
  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((p) => ({ ...p, [k]: val }))

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    setUploading(true)
    const urls = [...v.photoUrls]
    for (const f of Array.from(files).slice(0, MAX_OFFERING_PHOTOS - urls.length)) {
      const fd = new FormData()
      fd.append("image", f)
      const r = await uploadOfferingPhotoAction(fd)
      if (r.success) urls.push(r.data.url)
      else setError(r.error)
    }
    setUploading(false)
    set("photoUrls", urls)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const r = editing ? await updateThingToDoAction(editing.id, v) : await addThingToDoAction(spotId, v)
      if (!r.success) { toast.error(r.error); setError(r.error); return }
      toast.success("Saved successfully.")
      onClose()
      router.refresh()
    })
  }

  const label = (id: string, text: string, required?: boolean) => (
    <label htmlFor={id} className="text-sm font-semibold text-stone-900">{text}{required && <span className="text-red-500"> *</span>}</label>
  )
  const count = (k: TextKey) => <p className="text-right text-[11px] text-stone-400">{v[k].length}/{OFFERING_LIMITS[k]}</p>

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !isPending) onClose() }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle className="text-xl font-bold text-stone-900">{editing ? "Edit Activity" : "Add Activity"}</DialogTitle>
        <DialogDescription className="text-sm text-stone-500">
          {editing ? "Your changes go to the Tourism Office for approval before they show on the website." : `A new activity at ${spotName}. It shows on the website once the Tourism Office approves it.`}
        </DialogDescription>
        <form onSubmit={submit} noValidate aria-label={editing ? "Edit Activity" : "Add Activity"} className="space-y-4">
          {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}
          <div className="space-y-1.5">
            {label("ttdName", "Activity Name", true)}
            <Input id="ttdName" maxLength={OFFERING_LIMITS.name} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Waterfall Trekking" />
          </div>
          <section aria-label="Activity Photos" className="space-y-1.5">
            <p className="text-sm font-semibold text-stone-900">Activity Photos<span className="text-red-500"> *</span></p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {v.photoUrls.map((url, i) => (
                <div key={url} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-stone-200">
                  <Image src={url} alt={`Activity photo ${i + 1}`} fill sizes="140px" className="object-cover" />
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => set("photoUrls", v.photoUrls.filter((u) => u !== url))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {v.photoUrls.length < MAX_OFFERING_PHOTOS && (
                <label htmlFor="offeringPhotos" className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                  <span className="text-xs font-medium">{uploading ? "Uploading…" : "Add Photos"}</span>
                  <input id="offeringPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading} onChange={(e) => { void upload(e.target.files); e.target.value = "" }} />
                </label>
              )}
            </div>
          </section>
          <div className="space-y-1.5">
            {label("ttdDescription", "Description", true)}
            <Textarea id="ttdDescription" rows={3} maxLength={OFFERING_LIMITS.description} value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="What the activity is and what visitors can expect." />
            {count("description")}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              {label("ttdAccess", "Entrance / Access Information")}
              <Input id="ttdAccess" maxLength={OFFERING_LIMITS.accessInfo} value={v.accessInfo} onChange={(e) => set("accessInfo", e.target.value)} placeholder="e.g. ₱100 per person" />
            </div>
            <div className="space-y-1.5">
              {label("ttdBestTime", "Best Time to Visit")}
              <Input id="ttdBestTime" maxLength={OFFERING_LIMITS.bestTimeToVisit} value={v.bestTimeToVisit} onChange={(e) => set("bestTimeToVisit", e.target.value)} placeholder="e.g. Morning to late afternoon" />
            </div>
          </div>
          <div className="space-y-1.5">
            {label("ttdTips", "Visitor Tips")}
            <Textarea id="ttdTips" rows={2} maxLength={OFFERING_LIMITS.visitorTips} value={v.visitorTips} onChange={(e) => set("visitorTips", e.target.value)} placeholder="What to bring and safety reminders." />
            {count("visitorTips")}
          </div>
          <div className="flex justify-between gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={isPending} className="rounded-xl border border-stone-300 px-6 py-2.5 text-sm font-semibold text-stone-700">Cancel</button>
            <button type="submit" disabled={isPending || uploading} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Submit for Approval
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
