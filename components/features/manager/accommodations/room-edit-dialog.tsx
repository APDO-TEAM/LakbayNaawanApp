"use client"

import { useState, useTransition } from "react"
import Image from "@/components/shared/safe-image"
import { useRouter } from "next/navigation"
import { ImagePlus, Loader2, Trash2, AlertCircle, Plus, Images, FileText, Users, CircleDollarSign, Sparkles, ToggleRight, Save, type LucideIcon } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { ROOM_BED_TYPES } from "@/lib/validations/accommodation.schema"
import { managerCreateRoomTypeAction, managerUpdateRoomTypeAction, managerUploadRoomPhotoAction } from "@/app/manager/(protected)/accommodations/actions"
import { toast } from "@/components/shared/toast"

export interface RoomRecord {
  id: string
  name: string
  category?: string | null
  description: string | null
  capacity: number
  pricePerNight: number
  isAvailable: boolean
  bedCount: number | null
  bedType: string | null
  amenities: string[]
  imageUrls: string[]
}

const SUGGESTED_ROOM_AMENITIES = ["Air Conditioning", "Private Bathroom", "WiFi", "Television", "Towels", "Toiletries", "Refrigerator", "Hair Dryer", "Hot & Cold Shower", "Balcony", "Extra Bed", "Pool Access", "Kitchen"]

function Panel({ icon: Icon, title, description, className, children }: { icon: LucideIcon; title: string; description?: string; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("rounded-2xl border border-stone-200 p-4 space-y-3", className)}>
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon className="h-4 w-4" /></span>
        <div>
          <h3 className="font-semibold text-stone-900">{title}</h3>
          {description && <p className="text-xs text-stone-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

type Draft = Omit<RoomRecord, "id" | "capacity" | "pricePerNight" | "bedCount"> & { capacity: string; pricePerNight: string; bedCount: string }

const toDraft = (r?: RoomRecord | null): Draft => ({
  name: r?.name ?? "",
  category: r?.category ?? "",
  description: r?.description ?? "",
  capacity: String(r?.capacity ?? 2),
  pricePerNight: r ? String(r.pricePerNight) : "",
  isAvailable: r?.isAvailable ?? true,
  bedCount: r?.bedCount ? String(r.bedCount) : "",
  bedType: r?.bedType ?? "",
  amenities: r?.amenities ?? [],
  imageUrls: r?.imageUrls ?? [],
})

/** Add / Edit Room Accommodation modal (Revision Report §18.10). Save stays disabled until something changes. */
export function RoomEditDialog({ accommodationId, room, open, onClose }: { accommodationId: string; room: RoomRecord | null; open: boolean; onClose: () => void }) {
  const router = useRouter()
  const initial = toDraft(room)
  const [d, setD] = useState<Draft>(initial)
  const [customAmenity, setCustomAmenity] = useState("")
  const [uploading, setUploading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
  const dirty = JSON.stringify(d) !== JSON.stringify(initial)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    setUploading(true)
    const urls = [...d.imageUrls]
    for (const f of Array.from(files).slice(0, 12 - urls.length)) {
      const fd = new FormData()
      fd.append("image", f)
      const r = await managerUploadRoomPhotoAction(accommodationId, fd)
      if (r.success) urls.push(r.data.url)
      else setError(r.error)
    }
    setUploading(false)
    set("imageUrls", urls)
  }

  function toggleAmenity(a: string) {
    set("amenities", d.amenities.includes(a) ? d.amenities.filter((x) => x !== a) : [...d.amenities, a])
  }

  function save() {
    setError(null)
    const payload = {
      name: d.name.trim(),
      category: d.category?.trim() || null,
      description: d.description || null,
      capacity: Number(d.capacity),
      pricePerNight: Number(d.pricePerNight),
      isAvailable: d.isAvailable,
      bedCount: d.bedCount ? Number(d.bedCount) : null,
      bedType: d.bedType || null,
      amenities: d.amenities,
      imageUrls: d.imageUrls,
    }
    startTransition(async () => {
      const r = room ? await managerUpdateRoomTypeAction(room.id, accommodationId, payload) : await managerCreateRoomTypeAction(accommodationId, payload)
      if (!r.success) { toast.error(r.error);
        setError(r.error)
        return
      }
      toast.success("Saved successfully.")
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{room ? "Edit Room Accommodation" : "Add Room"}</DialogTitle>
          <DialogDescription>Update the information, photos, and amenities for this room. It&apos;s shown on the public Room Details page.</DialogDescription>
        </DialogHeader>
        {error && <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
          <Panel icon={Images} title="Room Photos" description="Upload and manage photos of this room. The first one is the main photo.">
            <div className="grid grid-cols-3 gap-2">
              {d.imageUrls.map((url, i) => (
                <div key={url} className={cn("relative overflow-hidden rounded-xl border border-stone-200", i === 0 ? "col-span-2 row-span-2 aspect-[4/3]" : "aspect-square")}>
                  <Image src={url} alt={`Room photo ${i + 1}`} fill sizes={i === 0 ? "360px" : "140px"} className="object-cover" />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">Main Photo</span>}
                  <button type="button" aria-label={`Remove room photo ${i + 1}`} onClick={() => set("imageUrls", d.imageUrls.filter((u) => u !== url))}
                    className="absolute right-1.5 top-1.5 rounded-md bg-black/60 p-1 text-white hover:bg-black/80"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              {d.imageUrls.length < 12 && (
                <label htmlFor="roomPhotos" className={cn("flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400", d.imageUrls.length === 0 ? "col-span-3 h-40" : "aspect-square")}>
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                  <span className="text-xs">{uploading ? "Uploading…" : "Upload Photos"}</span>
                  <input id="roomPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading} onChange={(e) => { void upload(e.target.files); e.target.value = "" }} />
                </label>
              )}
            </div>
          </Panel>

          <Panel icon={FileText} title="Basic Information">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="roomCategory">Room Category / Type</Label><Input id="roomCategory" value={d.category ?? ""} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Pacific Chalet" /></div>
              <div className="space-y-1.5"><Label htmlFor="roomName">Room Name <span className="text-red-500">*</span></Label><Input id="roomName" value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Pacific Chalet 1" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="roomDescription">Description</Label><Textarea id="roomDescription" rows={6} value={d.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="What makes this room comfortable — view, size, nearby facilities…" /></div>
          </Panel>

          <Panel icon={Users} title="Room Capacity & Beds">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="roomCapacity">Maximum Guests <span className="text-red-500">*</span></Label><Input id="roomCapacity" type="number" min={1} value={d.capacity} onChange={(e) => set("capacity", e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="roomBedCount">Number of Beds</Label><Input id="roomBedCount" type="number" min={1} value={d.bedCount} onChange={(e) => set("bedCount", e.target.value)} /></div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="roomBedType">Bed Type</Label>
              <select id="roomBedType" className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm" value={d.bedType ?? ""} onChange={(e) => set("bedType", e.target.value)}>
                <option value="">Select…</option>
                {ROOM_BED_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </Panel>

          <Panel icon={CircleDollarSign} title="Price">
            <div className="space-y-1.5"><Label htmlFor="roomPrice">Price per Night (₱) <span className="text-red-500">*</span></Label><Input id="roomPrice" type="number" min={0} value={d.pricePerNight} onChange={(e) => set("pricePerNight", e.target.value)} /></div>
          </Panel>

          <Panel icon={Sparkles} title="Room Amenities" description="Select the amenities available for this room.">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label="Room amenities">
              {[...new Set([...SUGGESTED_ROOM_AMENITIES, ...d.amenities])].map((a) => {
                const on = d.amenities.includes(a)
                return (
                  <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)}
                    className={cn("flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium", on ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-stone-200 text-stone-600 hover:border-stone-300")}>
                    <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border", on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300 bg-white")}>
                      {on && <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden><path d="M2.5 6.5l2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    </span>
                    {a}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input aria-label="Other amenity" placeholder="Other amenity" value={customAmenity} onChange={(e) => setCustomAmenity(e.target.value)} className="max-w-xs" />
              <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={!customAmenity.trim()}
                onClick={() => { const a = customAmenity.trim(); if (!d.amenities.includes(a)) set("amenities", [...d.amenities, a]); setCustomAmenity("") }}>
                <Plus className="mr-1 h-3.5 w-3.5" />Add
              </Button>
            </div>
          </Panel>

          <Panel icon={ToggleRight} title="Display Status" description="Whether this room is shown on the website. It isn't live availability or booking status.">
            <div className="space-y-2" role="radiogroup" aria-label="Display status">
              {[
                { value: true, label: "Active", sub: "This room is shown on the public website." },
                { value: false, label: "Inactive", sub: "This room is hidden from the website." },
              ].map((o) => (
                <label key={o.label} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3", d.isAvailable === o.value ? "border-emerald-300 bg-emerald-50/60" : "border-stone-200")}>
                  <input type="radio" name="roomStatus" checked={d.isAvailable === o.value} onChange={() => set("isAvailable", o.value)} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                  <span>
                    <span className={cn("block text-sm font-semibold", d.isAvailable === o.value ? "text-emerald-800" : "text-stone-800")}>{o.label}</span>
                    <span className="block text-xs text-stone-500">{o.sub}</span>
                  </span>
                </label>
              ))}
            </div>
          </Panel>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white" onClick={save}
            disabled={!dirty || isPending || uploading || !d.name.trim() || !d.pricePerNight}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="mr-1.5 h-4 w-4" />{room ? "Save Changes" : "Add Room"}</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
