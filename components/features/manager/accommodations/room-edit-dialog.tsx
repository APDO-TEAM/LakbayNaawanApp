"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ImagePlus, Loader2, X, AlertCircle, Plus } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { ROOM_BED_TYPES } from "@/lib/validations/accommodation.schema"
import { managerCreateRoomTypeAction, managerUpdateRoomTypeAction, managerUploadRoomPhotoAction } from "@/app/manager/accommodations/actions"

export interface RoomRecord {
  id: string
  name: string
  description: string | null
  capacity: number
  pricePerNight: number
  isAvailable: boolean
  bedCount: number | null
  bedType: string | null
  amenities: string[]
  imageUrls: string[]
}

const SUGGESTED_ROOM_AMENITIES = ["Air Conditioning", "Private Bathroom", "WiFi", "Television", "Towels", "Toiletries", "Refrigerator", "Hot & Cold Shower", "Pool Access", "Kitchen"]

type Draft = Omit<RoomRecord, "id" | "capacity" | "pricePerNight" | "bedCount"> & { capacity: string; pricePerNight: string; bedCount: string }

const toDraft = (r?: RoomRecord | null): Draft => ({
  name: r?.name ?? "",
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{room ? "Edit Room Accommodation" : "Add Room"}</DialogTitle>
          <DialogDescription>Shown on the public Room Details page.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {error && <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}

          <section className="space-y-2" aria-label="Room photos">
            <Label>Room Photos</Label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {d.imageUrls.map((url, i) => (
                <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-stone-200">
                  <Image src={url} alt={`Room photo ${i + 1}`} fill sizes="160px" className="object-cover" />
                  <button type="button" aria-label={`Remove room photo ${i + 1}`} onClick={() => set("imageUrls", d.imageUrls.filter((u) => u !== url))} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
                </div>
              ))}
              {d.imageUrls.length < 12 && (
                <label htmlFor="roomPhotos" className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400">
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                  <span className="text-xs">{uploading ? "Uploading…" : "Add photos"}</span>
                  <input id="roomPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={uploading} onChange={(e) => { void upload(e.target.files); e.target.value = "" }} />
                </label>
              )}
            </div>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4" aria-label="Room information">
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="roomName">Room Name *</Label><Input id="roomName" value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Pacific Chalet 1" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="roomDescription">Description</Label><Textarea id="roomDescription" rows={2} value={d.description ?? ""} onChange={(e) => set("description", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="roomCapacity">Maximum Guests *</Label><Input id="roomCapacity" type="number" min={1} value={d.capacity} onChange={(e) => set("capacity", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="roomPrice">Price per Night (₱) *</Label><Input id="roomPrice" type="number" min={0} value={d.pricePerNight} onChange={(e) => set("pricePerNight", e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="roomBedCount">Number of Beds</Label><Input id="roomBedCount" type="number" min={1} value={d.bedCount} onChange={(e) => set("bedCount", e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="roomBedType">Bed Type</Label>
              <select id="roomBedType" className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm" value={d.bedType ?? ""} onChange={(e) => set("bedType", e.target.value)}>
                <option value="">Select…</option>
                {ROOM_BED_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </section>

          <section className="space-y-2" aria-label="Room amenities">
            <Label>Room Amenities</Label>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...SUGGESTED_ROOM_AMENITIES, ...d.amenities])].map((a) => {
                const on = d.amenities.includes(a)
                return (
                  <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)}
                    className={cn("rounded-full border px-3 py-1 text-sm", on ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-300 text-stone-600")}>{a}</button>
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
          </section>

          <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm">
            <input id="roomActive" type="checkbox" checked={d.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span><span className="font-medium text-stone-900">Active</span> — show this room on the public website. This isn&apos;t live availability or booking status.</span>
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={isPending}>Cancel</Button>
            <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={save}
              disabled={!dirty || isPending || uploading || !d.name.trim() || !d.pricePerNight}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : room ? "Save Changes" : "Add Room"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
