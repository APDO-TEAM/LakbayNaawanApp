"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, Eye, Loader2, MapPin, Pencil, Plus, Search, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { LocationPickerModal } from "@/components/features/itinerary/location-picker-modal"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { cn } from "@/lib/utils"
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, type EventCategory, type EventInput } from "@/lib/validations/event.schema"
import { createEventAction, deleteEventAction, updateEventAction, uploadEventAdImageAction } from "@/app/admin/(protected)/events-ads/actions"

type Status = "UPCOMING" | "ONGOING" | "COMPLETED" | "ARCHIVED"
export interface AdminEvent {
  id: string; title: string; description: string | null; imageUrl: string; category: string; venue: string | null; address: string | null
  lat: number | null; lng: number | null; organizer: string | null; entranceFee: number | null
  eventStartAt: Date | null; eventEndAt: Date | null; startAt: Date; endAt: Date; isActive: boolean; status: Status
}

const TABS: [Status | "ALL", string][] = [["ALL", "All"], ["UPCOMING", "Upcoming"], ["ONGOING", "Ongoing"], ["COMPLETED", "Completed"], ["ARCHIVED", "Archived"]]
const STATUS_STYLE: Record<Status, string> = {
  UPCOMING: "bg-emerald-50 text-emerald-700 border-emerald-200", ONGOING: "bg-sky-50 text-sky-700 border-sky-200",
  COMPLETED: "bg-stone-100 text-stone-600 border-stone-200", ARCHIVED: "bg-amber-50 text-amber-700 border-amber-200",
}
const CATEGORY_STYLE: Record<string, string> = {
  FESTIVAL: "bg-rose-50 text-rose-700", CULTURAL: "bg-amber-50 text-amber-800", ENTERTAINMENT: "bg-violet-50 text-violet-700", COMMUNITY: "bg-sky-50 text-sky-700", OTHER: "bg-stone-100 text-stone-700",
}
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase()
const fmtDay = (d: Date) => new Date(d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })
/** "YYYY-MM-DD" and "HH:MM" in Manila time, for the date and time fields */
function parts(d: Date | null | undefined) {
  if (!d) return { day: "", time: "" }
  const s = new Date(new Date(d).getTime() + 8 * 3600_000).toISOString()
  return { day: s.slice(0, 10), time: s.slice(11, 16) }
}
const join = (day: string, time: string) => (day ? `${day}T${time || "00:00"}:00+08:00` : "")

/**
 * Events Management (#159): the Tourism Office's events — tabs by status, search, and a table with
 * view, edit and delete. Create / Edit Event holds the event's own details, its actual schedule, its
 * separate publication window and its location (pinned on the map within Naawan).
 */
export function EventsManager({ events }: { events: AdminEvent[] }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [tab, setTab] = useState<Status | "ALL">("ALL")
  const [q, setQ] = useState("")
  const [editing, setEditing] = useState<AdminEvent | "new" | null>(null)
  const [, startTransition] = useTransition()
  const count = (s: Status | "ALL") => (s === "ALL" ? events.length : events.filter((e) => e.status === s).length)
  const shown = events.filter((e) => (tab === "ALL" || e.status === tab) && (!q.trim() || `${e.title} ${e.venue ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())))

  async function remove(e: AdminEvent) {
    if (!(await confirm({ title: "Delete this event?", description: `"${e.title}" will be removed from the website and from Events Management.`, confirmLabel: "Delete Event", tone: "danger" }))) return
    startTransition(async () => { await deleteEventAction(e.id); router.refresh() })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Event status" className="flex flex-wrap gap-2">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm font-semibold", tab === k ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50")}>{l} ({count(k)})</button>
          ))}
        </nav>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events…" aria-label="Search events" className="h-10 w-56 rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm" />
          </div>
          <Button onClick={() => setEditing("new")} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Plus className="mr-1.5 h-4 w-4" />Add Event</Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-stone-50 hover:bg-stone-50">
              <TableHead>Event</TableHead><TableHead>Category</TableHead><TableHead>Schedule</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-stone-400">No events here yet.</TableCell></TableRow>}
            {shown.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-stone-100"><Image src={e.imageUrl} alt="" fill sizes="56px" className="object-cover" /></span>
                    <span className="max-w-[16rem] font-semibold text-stone-900">{e.title}</span>
                  </div>
                </TableCell>
                <TableCell><span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", CATEGORY_STYLE[e.category] ?? CATEGORY_STYLE.OTHER)}>{EVENT_CATEGORY_LABELS[e.category as EventCategory] ?? e.category}</span></TableCell>
                <TableCell className="whitespace-nowrap text-sm text-stone-700">{fmtDay(e.eventStartAt ?? e.startAt)}{(e.eventEndAt ?? e.endAt) && fmtDay(e.eventEndAt ?? e.endAt) !== fmtDay(e.eventStartAt ?? e.startAt) ? ` – ${fmtDay(e.eventEndAt ?? e.endAt)}` : ""}</TableCell>
                <TableCell><span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", STATUS_STYLE[e.status])}>{label(e.status)}</span></TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Link href={`/events/${e.id}`} target="_blank" aria-label={`View ${e.title}`} className="rounded-lg p-2 text-stone-600 hover:bg-stone-100"><Eye className="h-4 w-4" /></Link>
                    <button type="button" aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)} className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50"><Pencil className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Delete ${e.title}`} onClick={() => void remove(e)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing && <EventDialog event={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); router.refresh() }} />}
    </div>
  )
}

function EventDialog({ event, onClose, onSaved }: { event: AdminEvent | null; onClose: () => void; onSaved: () => void }) {
  const s0 = parts(event?.eventStartAt ?? event?.startAt), e0 = parts(event?.eventEndAt ?? event?.endAt), p0 = parts(event?.startAt), q0 = parts(event?.endAt)
  const [f, setF] = useState({
    title: event?.title ?? "", description: event?.description ?? "", imageUrl: event?.imageUrl ?? "", category: (event?.category ?? "") as EventCategory | "",
    organizer: event?.organizer ?? "", paid: !!event?.entranceFee, fee: event?.entranceFee ? String(event.entranceFee) : "",
    venue: event?.venue ?? "", address: event?.address ?? "", lat: event?.lat ?? null, lng: event?.lng ?? null,
    sDay: s0.day, sTime: s0.time, eDay: e0.day, eTime: e0.time, pDay: p0.day, pTime: p0.time, qDay: q0.day, qTime: q0.time, isActive: event?.isActive ?? true,
  })
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  async function upload(file: File) {
    setUploading(true); setError(null)
    const fd = new FormData(); fd.append("image", file)
    const r = await uploadEventAdImageAction(fd)
    setUploading(false)
    if (r.success) set({ imageUrl: r.data.url }); else setError(r.error)
  }

  function save() {
    setError(null)
    const data: EventInput = {
      title: f.title, description: f.description, imageUrl: f.imageUrl, category: f.category as EventCategory, organizer: f.organizer,
      entranceFee: f.paid ? Number(f.fee) || 0 : null, venue: f.venue, address: f.address, lat: f.lat, lng: f.lng,
      eventStartAt: join(f.sDay, f.sTime), eventEndAt: join(f.eDay, f.eTime), startAt: join(f.pDay, f.pTime), endAt: join(f.qDay, f.qTime), isActive: f.isActive,
    }
    if (f.paid && !(Number(f.fee) > 0)) { setError("Enter the entrance fee, or choose Free"); return }
    startTransition(async () => {
      const r = event ? await updateEventAction(event.id, data) : await createEventAction(data)
      if (!r.success) { setError(r.error); return }
      onSaved()
    })
  }

  const field = "h-10 rounded-xl"
  const head = "text-sm font-bold text-stone-900"
  const lbl = (t: string, req = true) => <span className="text-sm font-medium text-stone-800">{t}{req && <span className="text-red-500"> *</span>}</span>
  const dateTime = (name: string, day: string, time: string, onDay: (v: string) => void, onTime: (v: string) => void) => (
    <div className="grid grid-cols-2 gap-2">
      <Input type="date" aria-label={`${name} date`} value={day} onChange={(e) => onDay(e.target.value)} className={field} />
      <Input type="time" aria-label={`${name} time`} value={time} onChange={(e) => onTime(e.target.value)} className={field} />
    </div>
  )

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !isPending) onClose() }}>
      <DialogContent aria-label={event ? "Edit Event" : "Create Event"} className="sm:max-w-5xl">
        <DialogTitle className="text-xl font-bold">{event ? "Edit Event" : "Create Event"}</DialogTitle>
        <DialogDescription className="sr-only">The event&apos;s details, schedule, publication and location</DialogDescription>
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-label="Event Information" className="space-y-3 rounded-2xl border border-stone-200 p-4">
            <h3 className={head}>Event Information</h3>
            <label className="block space-y-1">{lbl("Event Name")}<Input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g., Araw ng Naawan Town Fiesta" className={field} /></label>
            <label className="block space-y-1">{lbl("Description")}<Textarea value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="Provide details about the event…" rows={3} className="rounded-xl" /></label>
            <label className="block space-y-1">{lbl("Event Category")}
              <select value={f.category} onChange={(e) => set({ category: e.target.value as EventCategory })} className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm">
                <option value="">Select category</option>
                {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{EVENT_CATEGORY_LABELS[c]}</option>)}
              </select>
            </label>
            <label className="block space-y-1">{lbl("Organizer")}<Input value={f.organizer} onChange={(e) => set({ organizer: e.target.value })} placeholder="e.g., Municipality of Naawan" className={field} /></label>
            <div className="space-y-1">
              {lbl("Entrance Fee")}
              <div className="flex flex-wrap items-center gap-2">
                <div role="radiogroup" aria-label="Entrance Fee" className="flex overflow-hidden rounded-xl border border-stone-200">
                  {[["Free", false], ["Paid", true]].map(([l, v]) => (
                    <button key={String(l)} type="button" role="radio" aria-checked={f.paid === v} onClick={() => set({ paid: v as boolean })}
                      className={cn("px-5 py-2 text-sm font-semibold", f.paid === v ? "bg-emerald-700 text-white" : "bg-white text-stone-700")}>{l}</button>
                  ))}
                </div>
                {f.paid && <Input type="number" min={1} aria-label="Entrance fee amount" value={f.fee} onChange={(e) => set({ fee: e.target.value })} placeholder="₱ amount" className={cn(field, "w-32")} />}
              </div>
            </div>
            <div className="space-y-1">
              {lbl("Event Image")}
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-stone-300 p-3 hover:bg-stone-50">
                {f.imageUrl ? <span className="relative h-16 w-24 overflow-hidden rounded-lg bg-stone-100"><Image src={f.imageUrl} alt="Event image" fill sizes="96px" className="object-cover" /></span> : <Upload className="h-6 w-6 text-stone-400" />}
                <span className="text-sm text-stone-600">{uploading ? "Uploading…" : f.imageUrl ? "Change image" : "Upload Image"}<span className="block text-xs text-stone-400">JPG, PNG or WebP</span></span>
                <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload event image" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file) }} />
              </label>
            </div>
          </section>

          <div className="space-y-4">
            <section aria-label="Event Schedule" className="space-y-3 rounded-2xl border border-stone-200 p-4">
              <h3 className={head}>Event Schedule</h3>
              <div className="space-y-1">{lbl("Event Start")}{dateTime("Event start", f.sDay, f.sTime, (v) => set({ sDay: v }), (v) => set({ sTime: v }))}</div>
              <div className="space-y-1">{lbl("Event End")}{dateTime("Event end", f.eDay, f.eTime, (v) => set({ eDay: v }), (v) => set({ eTime: v }))}</div>
            </section>
            <section aria-label="Publication Schedule" className="space-y-3 rounded-2xl border border-stone-200 p-4">
              <h3 className={head}>Publication Schedule <span className="block text-xs font-normal text-stone-500">When the event is visible on the website</span></h3>
              <div className="space-y-1">{lbl("Publish Start")}{dateTime("Publish start", f.pDay, f.pTime, (v) => set({ pDay: v }), (v) => set({ pTime: v }))}</div>
              <div className="space-y-1">{lbl("Publish End")}{dateTime("Publish end", f.qDay, f.qTime, (v) => set({ qDay: v }), (v) => set({ qTime: v }))}</div>
              <label className="flex items-center gap-2 text-sm font-medium text-stone-800"><input type="checkbox" checked={f.isActive} onChange={(e) => set({ isActive: e.target.checked })} className="h-4 w-4 accent-emerald-600" />Active (publicly visible within the publication schedule)</label>
            </section>
            <section aria-label="Event Location" className="space-y-3 rounded-2xl border border-stone-200 p-4">
              <h3 className={head}>Event Location</h3>
              <label className="block space-y-1">{lbl("Venue / Location")}<Input value={f.venue} onChange={(e) => set({ venue: e.target.value })} placeholder="e.g., Naawan Town Plaza" className={field} /></label>
              <label className="block space-y-1">{lbl("Address")}<Input value={f.address} onChange={(e) => set({ address: e.target.value })} placeholder="Naawan, Misamis Oriental" className={field} /></label>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-stone-600">{f.lat != null ? `Pinned: ${f.lat.toFixed(5)}, ${f.lng!.toFixed(5)}` : "Not pinned on the map yet"}</span>
                <Button type="button" variant="outline" onClick={() => setMapOpen(true)} className="rounded-xl border-emerald-200 text-emerald-800"><MapPin className="mr-1.5 h-4 w-4" />Pick on Map</Button>
              </div>
            </section>
          </div>
        </div>
        {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending} className="rounded-xl">Cancel</Button>
          <Button type="button" onClick={save} disabled={isPending || uploading} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">{isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save Event</Button>
        </div>
        <LocationPickerModal open={mapOpen} onClose={() => setMapOpen(false)} title="Pin the Event Location"
          initialLat={f.lat ?? undefined} initialLng={f.lng ?? undefined}
          onConfirm={(lbl, lat, lng) => set({ lat, lng, address: f.address || lbl })} />
      </DialogContent>
    </Dialog>
  )
}
