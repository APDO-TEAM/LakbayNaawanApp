"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Loader2, X, AlertCircle, Plus, Images, FileText, Search, Users, Clock, ShoppingBag, DoorOpen, ShieldCheck, Save } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { ActivityIcon } from "@/components/shared/activity-icon"
import { MAX_OFFERING_PHOTOS, OFFERING_LIMITS } from "@/lib/validations/activity-offering.schema"
import { addOfferingAction, updateOfferingAction, uploadOfferingPhotoAction } from "@/app/manager/activities/actions"

export interface OfficialActivity {
  id: string
  name: string
  icon: string | null
  description: string | null
}

export interface OfferingDetailsValues {
  photoUrls: string[]
  description: string | null
  whatToExpect: string | null
  suitableFor: string | null
  bestTimeToVisit: string | null
  whatToBring: string | null
  accessInfo: string | null
  safetyReminders: string | null
  isActive: boolean
}

type TextKey = keyof typeof OFFERING_LIMITS

const FIELDS: { key: Exclude<TextKey, "description">; label: string; hint: string; icon: typeof Search; placeholder: string; multiline?: boolean; column: "left" | "right" }[] = [
  { key: "whatToExpect", label: "What to Expect", hint: "Tell visitors what they can experience in this activity.", icon: Search, placeholder: "e.g. Clean pools, water slides, a play area and poolside views.", multiline: true, column: "left" },
  { key: "suitableFor", label: "Suitable For", hint: "Who can enjoy this activity?", icon: Users, placeholder: "e.g. Families, Friends, All Ages", column: "left" },
  { key: "bestTimeToVisit", label: "Best Time to Visit", hint: "When is the best time to enjoy this activity?", icon: Clock, placeholder: "e.g. Morning – Late Afternoon", column: "right" },
  { key: "whatToBring", label: "What to Bring", hint: "List recommended things to bring.", icon: ShoppingBag, placeholder: "e.g. Swimwear, towel, extra clothes, sunscreen", column: "right" },
  { key: "accessInfo", label: "Entrance / Access Information", hint: "Entrance requirements or how to access it.", icon: DoorOpen, placeholder: "e.g. Included in resort entry fee", column: "right" },
  { key: "safetyReminders", label: "Safety Reminders", hint: "Add important safety tips for visitors.", icon: ShieldCheck, placeholder: "e.g. Follow pool rules and lifeguard instructions.", multiline: true, column: "right" },
]

interface OfferingDialogProps {
  open: boolean
  onClose: () => void
  spotId: string
  spotName: string
  /** Official activities this spot doesn't offer yet (add mode). */
  available: OfficialActivity[]
  /** Edit mode: the offering being changed. */
  editing?: ({ id: string; activity: OfficialActivity } & OfferingDetailsValues) | null
}

const EMPTY: OfferingDetailsValues = { photoUrls: [], description: "", whatToExpect: "", suitableFor: "", bestTimeToVisit: "", whatToBring: "", accessInfo: "", safetyReminders: "", isActive: true }

/** Add / Edit Activity Offered (Revision Report v2 §5.2). */
export function OfferingDialog({ open, onClose, spotId, spotName, available, editing }: OfferingDialogProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [activityId, setActivityId] = useState(editing?.activity.id ?? "")
  const [v, setV] = useState<OfferingDetailsValues>(editing ? { ...EMPTY, ...editing } : EMPTY)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof OfferingDetailsValues>(k: K, val: OfferingDetailsValues[K]) => setV((p) => ({ ...p, [k]: val }))
  const chosen = editing?.activity ?? available.find((a) => a.id === activityId)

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

  function save() {
    setError(null)
    const clean = (s: string | null) => (s?.trim() ? s.trim() : null)
    const payload = {
      activityId,
      photoUrls: v.photoUrls,
      description: clean(v.description),
      whatToExpect: clean(v.whatToExpect),
      suitableFor: clean(v.suitableFor),
      bestTimeToVisit: clean(v.bestTimeToVisit),
      whatToBring: clean(v.whatToBring),
      accessInfo: clean(v.accessInfo),
      safetyReminders: clean(v.safetyReminders),
      isActive: v.isActive,
    }
    startTransition(async () => {
      const r = editing ? await updateOfferingAction(editing.id, payload) : await addOfferingAction(spotId, payload)
      if (!r.success) {
        setError(r.error)
        return
      }
      onClose()
      router.refresh()
    })
  }

  const counter = (k: TextKey) => <p className="text-right text-[11px] text-stone-400">{(v[k] ?? "").length}/{OFFERING_LIMITS[k]}</p>
  const field = (f: (typeof FIELDS)[number]) => (
    <div key={f.key} className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 space-y-1.5">
      <label htmlFor={`of-${f.key}`} className="flex items-start gap-2">
        <f.icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <span><span className="block text-sm font-semibold text-stone-900">{f.label}</span><span className="block text-xs text-stone-500">{f.hint}</span></span>
      </label>
      {f.multiline ? (
        <Textarea id={`of-${f.key}`} rows={2} maxLength={OFFERING_LIMITS[f.key]} value={v[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} className="bg-white" />
      ) : (
        <Input id={`of-${f.key}`} maxLength={OFFERING_LIMITS[f.key]} value={v[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} className="bg-white" />
      )}
      {counter(f.key)}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Thing to Do" : "Add Thing to Do"}</DialogTitle>
          <DialogDescription>
            {chosen ? `Update how ${chosen.name} is experienced at ${spotName}.` : `Choose an official activity that ${spotName} offers.`}
          </DialogDescription>
        </DialogHeader>

        {error && <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5">
          <div className="space-y-4">
            {editing ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sky-600"><ActivityIcon icon={editing.activity.icon} className="h-5 w-5" /></span>
                <div>
                  <p className="font-semibold text-stone-900">Thing to Do Category: {editing.activity.name}</p>
                  <p className="text-xs text-stone-500">Categories are created by the Tourism Admin. You cannot change the category.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-stone-900">Thing to Do Category <span className="text-red-500">*</span></p>
                {available.length === 0 ? (
                  <p className="text-sm text-stone-500">Your spot already offers every official category.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Thing to Do Category">
                    {available.map((a) => (
                      <button key={a.id} type="button" role="radio" aria-checked={activityId === a.id} onClick={() => setActivityId(a.id)}
                        className={cn("flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm transition-colors",
                          activityId === a.id ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-stone-200 hover:border-emerald-200")}>
                        <ActivityIcon icon={a.icon} className="h-4 w-4 shrink-0" />{a.name}
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-xs text-stone-400">Only the Tourism Office can add new categories.</p>
              </div>
            )}

            <section aria-label="Activity photos" className="space-y-2">
              <p className="flex items-center gap-2 text-sm font-semibold text-stone-900"><Images className="h-4 w-4 text-emerald-600" />Activity Photos <span className="text-red-500">*</span></p>
              <p className="text-xs text-stone-500 -mt-1">Upload actual photos of this activity at your establishment (you can upload multiple photos).</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {v.photoUrls.map((url, i) => (
                  <div key={url} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-stone-200">
                    <Image src={url} alt={`${chosen?.name ?? "Activity"} photo ${i + 1}`} fill sizes="160px" className="object-cover" />
                    <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => set("photoUrls", v.photoUrls.filter((u) => u !== url))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
                  </div>
                ))}
                {v.photoUrls.length < MAX_OFFERING_PHOTOS && (
                  <label htmlFor="offeringPhotos" className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                    {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                    <span className="text-xs font-medium">{uploading ? "Uploading…" : "Add Photos"}</span>
                    <span className="text-[10px]">(Max {MAX_OFFERING_PHOTOS})</span>
                    <input id="offeringPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading} onChange={(e) => { void upload(e.target.files); e.target.value = "" }} />
                  </label>
                )}
              </div>
            </section>

            <div className="space-y-1.5">
              <label htmlFor="of-description" className="flex items-start gap-2">
                <FileText className="mt-0.5 h-4 w-4 text-emerald-600" />
                <span><span className="block text-sm font-semibold text-stone-900">Description <span className="text-red-500">*</span></span><span className="block text-xs text-stone-500">Describe how this activity can be experienced at your establishment.</span></span>
              </label>
              <Textarea id="of-description" rows={3} maxLength={OFFERING_LIMITS.description} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder={chosen?.description ?? ""} />
              {counter("description")}
            </div>
            {FIELDS.filter((f) => f.column === "left").map(field)}
          </div>

          <div className="space-y-4">
            {FIELDS.filter((f) => f.column === "right").map(field)}
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-stone-900">Status <span className="text-red-500">*</span></legend>
              <div className="grid grid-cols-2 gap-2">
                {[{ val: true, label: "Active", sub: "Shown on your destination page and the public activity page." }, { val: false, label: "Inactive", sub: "Hidden from the public activity page." }].map((o) => (
                  <label key={o.label} className={cn("flex cursor-pointer gap-2 rounded-xl border-2 p-3", v.isActive === o.val ? "border-emerald-500 bg-emerald-50" : "border-stone-200")}>
                    <input type="radio" name="offeringStatus" aria-label={o.label} checked={v.isActive === o.val} onChange={() => set("isActive", o.val)} className="mt-1" />
                    <span><span className="block text-sm font-semibold text-stone-900">{o.label}</span><span className="block text-xs text-stone-500">{o.sub}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="flex justify-between gap-2 pt-2">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={save} disabled={isPending || uploading || (!editing && !activityId)}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="mr-1.5 h-4 w-4" />{editing ? "Save Changes" : "Add Thing to Do"}</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
