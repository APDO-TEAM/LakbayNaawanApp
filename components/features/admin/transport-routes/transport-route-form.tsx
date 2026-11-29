"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Info, Loader2, Save, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ROUTE_FORM_TYPES, TRANSPORT_TYPE_LABELS, TRANSPORT_TYPES } from "@/lib/validations/transport-route.schema"
import { saveRouteGroupAction, saveTransportRouteBatchAction } from "@/app/admin/(protected)/transport-routes/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { toast } from "@/components/shared/toast"
import { haversineKm } from "@/lib/utils/geo"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { cn } from "@/lib/utils"

type TransportType = (typeof TRANSPORT_TYPES)[number]
type Spot = { id: string; name: string; lat?: number | null; lng?: number | null }
const label = (t: string) => TRANSPORT_TYPE_LABELS[t as TransportType] ?? t

/** A searchable checklist (#380) */
function CheckList({ id, title, spots, value, onChange, disabledIds = [] }: { id: string; title: string; spots: Spot[]; value: string[]; onChange: (v: string[]) => void; disabledIds?: string[] }) {
  const [q, setQ] = useState("")
  const shown = spots.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
  const toggle = (sid: string) => onChange(value.includes(sid) ? value.filter((x) => x !== sid) : [...value, sid])
  return (
    <fieldset aria-label={title} className="space-y-2">
      <legend className="mb-1.5 text-sm font-semibold text-stone-900">{title} <span className="text-red-500">*</span> <span className="font-normal text-stone-500">({value.length} selected)</span></legend>
      <div className="rounded-xl border border-stone-200 bg-white">
        <div className="relative border-b border-stone-100 p-2">
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search locations…" aria-label={`Search ${title}`} className="h-9 w-full rounded-lg border border-stone-200 pl-8 pr-2 text-sm" />
        </div>
        <ul className="max-h-56 space-y-0.5 overflow-y-auto p-2">
          {shown.map((s) => (
            <li key={s.id}>
              <label className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-[#E8F5EE]", disabledIds.includes(s.id) && "cursor-not-allowed opacity-40")}>
                <input type="checkbox" checked={value.includes(s.id)} disabled={disabledIds.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 accent-[#115C35]" />
                {s.name}
              </label>
            </li>
          ))}
          {shown.length === 0 && <li className="px-2 py-2 text-sm text-stone-500">No locations match.</li>}
        </ul>
      </div>
    </fieldset>
  )
}

interface FormProps {
  mode: "create" | "edit"
  spots: Spot[]
  /** Routes already registered (any status), to show duplicates in the preview */
  existing: { from: string; to: string; type: string; isActive: boolean }[]
  defaults?: { fromSpotIds?: string[]; toSpotIds?: string[]; transportTypes?: string[]; fare?: number; isBidirectional?: boolean; isActive?: boolean }
  /** Edit: the grouped row being edited */
  group?: { ids: string[]; fromName: string; toName: string }
}

/**
 * Add Transportation Route (#380): searchable checklists for several From and To locations, Motorcycle,
 * Bajaj and Habal-habal, one fare, both directions or one, Active, and a preview of the actual route
 * combinations (with distance and time from the map, and any that already exist) before saving them all.
 * Edit changes one grouped row: its ride types, fare, direction and status.
 */
export function TransportRouteForm({ mode, spots, existing, defaults, group }: FormProps) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [from, setFrom] = useState<string[]>(defaults?.fromSpotIds ?? [])
  const [to, setTo] = useState<string[]>(defaults?.toSpotIds ?? [])
  const [types, setTypes] = useState<string[]>(defaults?.transportTypes ?? [])
  const [fare, setFare] = useState(defaults?.fare != null ? String(defaults.fare) : "")
  const [both, setBoth] = useState(defaults?.isBidirectional ?? true)
  const [active, setActive] = useState(defaults?.isActive ?? true)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const touch = () => { setDirty(true); setError(null) }
  // Older routes keep their own type visible on Edit (e.g. Tricycle) so it can be removed
  const typeOptions = [...new Set<string>([...ROUTE_FORM_TYPES, ...(mode === "edit" ? defaults?.transportTypes ?? [] : [])])]
  const byId = useMemo(() => new Map(spots.map((s) => [s.id, s])), [spots])

  const isDup = (f: string, t: string, ty: string) => existing.some((r) => r.type === ty && ((r.from === f && r.to === t) || (r.from === t && r.to === f)))
  const combos = mode === "create"
    ? from.flatMap((f) => to.filter((t) => t !== f).map((t) => ({ f, t, newTypes: types.filter((ty) => !isDup(f, t, ty)), dupTypes: types.filter((ty) => isDup(f, t, ty)) })))
    : []
  // Each From → To with at least one new ride type is one route (its ride types share the fare)
  const newCount = combos.filter((c) => c.newTypes.length > 0).length

  async function cancel() {
    if (dirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push("/admin/transport-routes")
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === "create" && !from.length) { setError("Select at least one From location"); return }
    if (mode === "create" && !to.length) { setError("Select at least one To location"); return }
    if (!types.length) { setError("Select at least one transport type"); return }
    const amount = Number(fare)
    if (fare.trim() === "" || !Number.isFinite(amount) || amount < 0) { setError("Enter the fare price"); return }
    if (mode === "create" && newCount === 0) { setError("These transportation fare routes already exist. Use Edit to change a fare."); return }
    startTransition(async () => {
      if (mode === "edit" && group) {
        const r = await saveRouteGroupAction({ ids: group.ids, transportTypes: types, fare: amount, isBidirectional: both, isActive: active })
        if (!r.success) { setError(r.error); toast.error(r.error); return }
        toast.success(r.data.duplicates.length ? `Fare route updated. ${r.data.duplicates.map(label).join(", ")} already exists, so it wasn't added again.` : "Fare route updated.")
      } else {
        const r = await saveTransportRouteBatchAction({ fromSpotIds: from, toSpotIds: to, transportTypes: types, fare: amount, isBidirectional: both, isActive: active })
        if (!r.success) { setError(r.error); toast.error(r.error); return }
        toast.success(`${r.data.created} fare route${r.data.created === 1 ? "" : "s"} saved.${r.data.duplicates.length ? ` ${r.data.duplicates.length} already existed and were left as they were.` : ""}`)
      }
      setDirty(false)
      router.push("/admin/transport-routes")
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Transportation Route" className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {mode === "create" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CheckList id="fromSpots" title="From Locations" spots={spots} value={from} onChange={(v) => { touch(); setFrom(v) }} />
          <CheckList id="toSpots" title="To Locations" spots={spots} value={to} onChange={(v) => { touch(); setTo(v) }} />
        </div>
      ) : (
        <p className="rounded-xl bg-[#F5F6F5] px-4 py-3 text-sm font-semibold text-[#202520]">{group?.fromName} → {group?.toName}</p>
      )}

      <fieldset aria-label="Transport Types">
        <legend className="mb-1.5 text-sm font-semibold text-stone-900">Transport Types <span className="text-red-500">*</span></legend>
        <div className="flex flex-wrap gap-2">
          {typeOptions.map((t) => {
            const on = types.includes(t)
            return (
              <label key={t} className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold", on ? "border-[#115C35] bg-[#E8F5EE] text-[#115C35]" : "border-stone-200 bg-white text-stone-700")}>
                <input type="checkbox" checked={on} onChange={() => { touch(); setTypes(on ? types.filter((x) => x !== t) : [...types, t]) }} className="h-4 w-4 accent-[#115C35]" />
                {label(t)}
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[minmax(0,16rem)_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="fare">Fare Price (₱) <span className="text-red-500">*</span></Label>
          <Input id="fare" type="number" min={0} step="any" inputMode="decimal" placeholder="Enter fare price" value={fare} onChange={(e) => { touch(); setFare(e.target.value) }} className="h-10 rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 pb-2">
          <label className="flex items-center gap-2 text-sm text-stone-800"><input id="isBidirectional" type="checkbox" checked={both} onChange={(e) => { touch(); setBoth(e.target.checked) }} className="h-4 w-4 accent-[#115C35]" />Use same fare for reverse route</label>
          <label className="flex items-center gap-2 text-sm text-stone-800"><input id="isActive" type="checkbox" checked={active} onChange={(e) => { touch(); setActive(e.target.checked) }} className="h-4 w-4 accent-[#115C35]" />Active</label>
        </div>
      </div>

      {mode === "create" && (
        <section aria-label="Preview" className="rounded-xl border border-[#cfe9da] bg-[#E8F5EE]/60 p-4">
          <p className="flex items-center gap-2 font-bold text-[#115C35]"><Info className="h-4 w-4" />Preview: {newCount} route{newCount === 1 ? "" : "s"} will be created</p>
          <p className="mb-2 text-xs text-stone-600">Distance and estimated travel time are calculated from the map locations.</p>
          {combos.length > 0 && (
            <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
              {combos.map((c) => {
                const a = byId.get(c.f), b = byId.get(c.t)
                const km = a?.lat != null && a?.lng != null && b?.lat != null && b?.lng != null ? haversineKm(a.lat, a.lng, b.lat, b.lng) : null
                return (
                  <li key={`${c.f}-${c.t}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5">
                    <span className="font-medium text-[#202520]">{a?.name} → {b?.name}{both ? " (both ways)" : ""}</span>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs text-stone-600">
                      {km != null && <span>~{km.toFixed(1)} km · ~{estimateTravelMinutes(km)} min</span>}
                      {c.newTypes.map((t) => <span key={t} className="rounded-full bg-[#E8F5EE] px-2 py-0.5 font-semibold text-[#115C35]">{label(t)}</span>)}
                      {c.dupTypes.map((t) => <span key={t} title="Already registered — not saved again" className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-[#D97706]">{label(t)} · exists</span>)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="rounded-xl" onClick={cancel} disabled={isPending}>Cancel</Button>
        <Button type="submit" disabled={isPending} className="rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a]">
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{mode === "create" ? "Save Routes" : "Save Changes"}
        </Button>
      </div>
    </form>
  )
}
