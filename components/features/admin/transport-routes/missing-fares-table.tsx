"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Info, Loader2, Save, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MultiSelect } from "@/components/shared/multi-select"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { toast } from "@/components/shared/toast"
import { ROUTE_FORM_TYPES, TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { saveMissingFaresAction } from "@/app/admin/(protected)/transport-routes/actions"

export interface MissingRow { id: string; fromSpotId: string; toSpotId: string; fromName: string; toName: string; distance: string; transportType: string | null }
type Draft = { fare: string; types: string[]; both: boolean }

const TYPE_OPTIONS = ROUTE_FORM_TYPES.map((t) => ({ value: t, label: TRANSPORT_TYPE_LABELS[t] }))

/**
 * Routes Needing Fare Information (#380): tick the routes, enter each one's fare, transport types and
 * Both Ways right in its row, and Save Selected Routes registers them all at once. Saved routes move to
 * Active Routes; unselected or unfinished ones stay here.
 */
export function MissingFaresTable({ rows }: { rows: MissingRow[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [selected, setSelected] = useState<string[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => Object.fromEntries(rows.map((r) => [r.id, {
    fare: "", types: r.transportType && (ROUTE_FORM_TYPES as readonly string[]).includes(r.transportType) ? [r.transportType] : [], both: true,
  }])))
  const [error, setError] = useState<string | null>(null)
  const all = rows.length > 0 && selected.length === rows.length
  const set = (id: string, patch: Partial<Draft>) => { setDrafts((d) => ({ ...d, [id]: { ...d[id], ...patch } })); setError(null) }
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  function save() {
    setError(null)
    const chosen = rows.filter((r) => selected.includes(r.id))
    if (!chosen.length) { setError("Select at least one route"); return }
    const bad = chosen.find((r) => { const d = drafts[r.id]; return d.fare.trim() === "" || !(Number(d.fare) >= 0) || d.types.length === 0 })
    if (bad) { setError(`Enter the fare and transport type for ${bad.fromName} → ${bad.toName}.`); return }
    startTransition(async () => {
      const r = await saveMissingFaresAction(chosen.map((c) => ({ fromSpotId: c.fromSpotId, toSpotId: c.toSpotId, transportTypes: drafts[c.id].types, fare: Number(drafts[c.id].fare), isBidirectional: drafts[c.id].both })))
      if (!r.success) { setError(r.error); toast.error(r.error); return }
      toast.success(`${chosen.length} route${chosen.length === 1 ? "" : "s"} saved and moved to Active Routes.${r.data.duplicates.length ? ` ${r.data.duplicates.length} fare${r.data.duplicates.length === 1 ? " was" : "s were"} already registered.` : ""}`)
      setSelected([])
      router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 rounded-xl border border-[#cfe9da] bg-[#E8F5EE] px-4 py-3 text-sm text-[#115C35]"><Info className="h-4 w-4 shrink-0" />Enter the fare and transportation details for each route, then save them together.</p>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}
      <div className="rounded-2xl border border-stone-200 bg-white">
        {/* Phones show each route as a card (#405); the roles keep it a table for screen readers */}
        <table role="table" className="block w-full text-sm md:table md:table-fixed" aria-label="Routes needing fare information">
          <thead role="rowgroup" className="block text-left text-[#202520] md:table-header-group">
            <tr role="row" className="flex items-center rounded-t-2xl bg-[#E8F5EE]/70 px-1 md:table-row md:bg-transparent md:[&>th]:bg-[#E8F5EE]/70">
              <th role="columnheader" className="px-3 py-3 md:w-10 md:rounded-tl-2xl"><input type="checkbox" aria-label="Select all routes" checked={all} onChange={() => setSelected(all ? [] : rows.map((r) => r.id))} className="h-4 w-4 accent-[#115C35]" /></th>
              <th role="columnheader" className="px-3 py-3">Route (From → To)</th>
              <th role="columnheader" className="hidden w-[16%] px-3 py-3 md:table-cell">Distance · Time</th>
              <th role="columnheader" className="hidden w-[28%] px-3 py-3 md:table-cell">Transport Type(s)</th>
              <th role="columnheader" className="hidden w-28 px-3 py-3 md:table-cell">Fare (₱)</th>
              <th role="columnheader" className="hidden w-24 px-3 py-3 text-center md:table-cell md:rounded-tr-2xl">Both Ways</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="block divide-y divide-stone-100 md:table-row-group">
            {rows.map((r) => {
              const d = drafts[r.id], on = selected.includes(r.id)
              return (
                <tr role="row" key={r.id} aria-label={`${r.fromName} → ${r.toName}`} className={cn("relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 p-2 pl-9 md:table-row md:p-0", on && "bg-[#E8F5EE]/40")}>
                  <td role="cell" className="absolute left-1 top-2 px-3 py-2 md:static"><input type="checkbox" aria-label={`Select ${r.fromName} → ${r.toName}`} checked={on} onChange={() => toggle(r.id)} className="h-4 w-4 accent-[#115C35]" /></td>
                  <td role="cell" className="col-span-2 break-words px-3 py-2 font-medium text-[#202520]">{r.fromName} → {r.toName}</td>
                  <td role="cell" className="col-span-2 px-3 text-stone-600 md:py-2">{r.distance}</td>
                  <td role="cell" className="col-span-2 px-3 py-2">
                    <MultiSelect id={`types-${r.id}`} label={`Transport types for ${r.fromName} → ${r.toName}`} options={TYPE_OPTIONS} value={d.types}
                      onChange={(v) => { set(r.id, { types: v }); if (!on && v.length) setSelected((s) => [...s, r.id]) }} placeholder="Select types" maxTags={3} />
                  </td>
                  <td role="cell" className="px-3 py-2">
                    <label className="relative block">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500">₱</span>
                      <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Fare for ${r.fromName} → ${r.toName}`} value={d.fare}
                        onChange={(e) => { set(r.id, { fare: e.target.value }); if (!on && e.target.value) setSelected((s) => [...s, r.id]) }}
                        className="h-9 w-full rounded-lg border border-stone-200 pl-7 pr-2" />
                    </label>
                  </td>
                  <td role="cell" className="px-3 py-2 text-center"><span aria-hidden className="mr-2 text-xs text-stone-600 md:hidden">Both ways</span><Switch className="data-checked:bg-[#115C35]" aria-label={`Both ways for ${r.fromName} → ${r.toName}`} checked={d.both} onCheckedChange={(v) => set(r.id, { both: v })} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className={cn(selected.length > 0 && "sticky bottom-3", "flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cfe9da] bg-white px-4 py-3 shadow-md")}>
        <p role="status" aria-label="Selected routes" className="flex items-center gap-2 font-bold text-[#115C35]"><CheckCircle2 className="h-5 w-5" />{selected.length} route{selected.length === 1 ? "" : "s"} selected</p>
        <p className="hidden text-xs text-stone-500 sm:block">Selected routes are added to Active Routes after saving.</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="rounded-xl" disabled={isPending || !selected.length} onClick={() => setSelected([])}>Cancel</Button>
          <Button type="button" onClick={save} disabled={isPending || !selected.length} className="rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a]">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save Selected Routes
          </Button>
        </div>
      </div>
    </div>
  )
}
