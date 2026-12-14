"use client"

import { manilaToday, reportPeriodError } from "@/lib/utils/report-period"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"

const RANGES = [["week", "This Week"], ["month", "This Month"], ["year", "This Year"], ["custom", "Custom Date Range"]] as const

/**
 * Peak Visitor Analytics filters (#167): the period, and for the Admin the tourist spot.
 * They live in the URL (peak, peakFrom, peakTo, peakSpot), so the cards and charts are
 * recalculated on the server for exactly what is selected.
 */
export function PeakFilters({ range, from, to, spotId, spots, allSpotsLabel }: {
  range: string; from: string; to: string; spotId: string
  /** Tourist spots the viewer may filter by; omitted for a manager with one spot. */
  spots?: { id: string; name: string }[]
  allSpotsLabel?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [isPending, start] = useTransition()
  const [custom, setCustom] = useState(range === "custom")
  const [f, setF] = useState(from)
  const [t, setT] = useState(to)

  function go(next: Record<string, string | null>) {
    const p = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    start(() => router.replace(`${pathname}?${p}`, { scroll: false }))
  }
  const active = custom ? "custom" : range
  // #365: no end before the start and no future dates
  const today = manilaToday()
  const rangeError = f && t ? reportPeriodError({ type: "CUSTOM", dateFrom: f, dateTo: t }, today) : null

  return (
    <div className={cn("flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between", isPending && "opacity-60")}>
      <div className="space-y-2">
        <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
          {RANGES.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={active === key}
              onClick={() => { if (key === "custom") { setCustom(true); return } setCustom(false); go({ peak: key, peakFrom: null, peakTo: null }) }}
              className={cn("rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                active === key ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
              {label}
            </button>
          ))}
        </div>
        {custom && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!rangeError) go({ peak: "custom", peakFrom: f, peakTo: t }) }}>
            <label className="text-xs font-medium text-stone-600">From
              <input type="date" value={f} max={t && t < today ? t : today} onChange={(e) => setF(e.target.value)} required className="mt-1 block h-10 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-900" />
            </label>
            <label className="text-xs font-medium text-stone-600">To
              <input type="date" value={t} min={f || undefined} max={today} onChange={(e) => setT(e.target.value)} required className="mt-1 block h-10 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-900" />
            </label>
            <button type="submit" disabled={!f || !t || !!rangeError} className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-50">Apply</button>
            {rangeError && <p role="alert" className="basis-full text-sm font-medium text-red-700">{rangeError}</p>}
          </form>
        )}
      </div>
      {spots && (
        <label className="text-xs font-medium text-stone-600">Tourist Spot
          <select aria-label="Tourist Spot" value={spotId} onChange={(e) => go({ peakSpot: e.target.value || null })}
            className="mt-1 block h-10 w-full min-w-56 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-900 lg:w-auto">
            <option value="">{allSpotsLabel ?? "All Tourist Spots"}</option>
            {spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
