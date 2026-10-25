"use client"

import { useState } from "react"
import Image from "next/image"
import { GripVertical, Trash2, Plus, Route, ArrowLeft, ArrowRight, ChevronUp, ChevronDown, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { PlanPick, PlanSpot } from "@/components/features/itinerary/custom-spot-picker"

const R = 6371
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Nearest-next order from the starting point, keeping exactly the chosen spots (Optimize Route). */
export function optimizeDayOrder(ids: string[], byId: Map<string, PlanSpot>, start: { lat: number; lng: number } | null): string[] {
  const left = ids.filter((id) => byId.has(id))
  if (!start || left.length < 2) return ids
  const out: string[] = []
  let cur = start
  while (left.length) {
    let best = 0
    for (let i = 1; i < left.length; i++) if (km(cur, byId.get(left[i])!) < km(cur, byId.get(left[best])!)) best = i
    const [id] = left.splice(best, 1)
    out.push(id)
    cur = byId.get(id)!
  }
  return out
}

/**
 * Step 3 — Arrange Day-by-Day (Revision Report v3 §4.2): empty Day 1…N prepared from
 * the trip details, drag-and-drop between and within days, Remove, + Add Another
 * Destination, and Optimize Route. Times, fares and costs follow in the draft.
 */
export function CustomDayPlanner({ spots, numberOfDays, picks, onChange, start, onAddToDay, onBack, onBuild, building }: {
  spots: PlanSpot[]
  numberOfDays: number
  picks: PlanPick[]
  onChange: (picks: PlanPick[]) => void
  start: { lat: number; lng: number } | null
  onAddToDay: (day: number) => void
  onBack: () => void
  onBuild: () => void
  building: boolean
}) {
  const byId = new Map(spots.map((s) => [s.id, s]))
  const [dragId, setDragId] = useState<string | null>(null)
  const [overDay, setOverDay] = useState<number | null>(null)
  const [optimized, setOptimized] = useState(false)
  const days = Array.from({ length: numberOfDays }, (_, i) => i + 1)
  const ofDay = (d: number) => picks.filter((p) => p.dayNumber === d)

  // Move a spot to a day, before another spot (or to the end)
  function moveTo(spotId: string, day: number, beforeId?: string) {
    if (spotId === beforeId) return
    const moving = picks.find((p) => p.spotId === spotId)
    if (!moving) return
    const rest = picks.filter((p) => p.spotId !== spotId)
    const idx = beforeId ? rest.findIndex((p) => p.spotId === beforeId) : -1
    const next = { ...moving, dayNumber: day }
    if (idx >= 0) rest.splice(idx, 0, next)
    else {
      const lastOfDay = rest.map((p) => p.dayNumber).lastIndexOf(day)
      rest.splice(lastOfDay >= 0 ? lastOfDay + 1 : rest.length, 0, next)
    }
    setOptimized(false)
    onChange(rest)
  }
  function step(spotId: string, dir: -1 | 1) {
    const p = picks.find((x) => x.spotId === spotId)!
    const same = ofDay(p.dayNumber)
    const i = same.findIndex((x) => x.spotId === spotId) + dir
    if (i < 0 || i >= same.length) return
    moveTo(spotId, p.dayNumber, dir === -1 ? same[i].spotId : same[i + 1]?.spotId)
  }
  function optimize() {
    const next: PlanPick[] = []
    for (const d of days) next.push(...optimizeDayOrder(ofDay(d).map((p) => p.spotId), byId, start).map((spotId) => ({ spotId, dayNumber: d })))
    onChange(next)
    setOptimized(true)
  }
  const dayKm = (d: number) => {
    let cur = start, total = 0
    for (const p of ofDay(d)) { const s = byId.get(p.spotId); if (!s) continue; if (cur) total += km(cur, s); cur = s }
    return total
  }

  return (
    <section aria-label="Arrange Day-by-Day Itinerary" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-stone-900">Step 3: Arrange Your Days</h2>
          <p className="text-sm text-stone-500 mt-0.5">Drag destinations to reorder or move them to another day. Optimize Route keeps your picks and puts each day in the nearest order.</p>
        </div>
        <Button type="button" variant="outline" onClick={optimize} className="shrink-0 rounded-xl border-emerald-600 text-emerald-800">
          <Route className="mr-1.5 h-4 w-4" />Optimize Route
        </Button>
      </div>
      {optimized && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Route optimized — each day now starts with the nearest destination. Your chosen spots are unchanged.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {days.map((d) => {
          const list = ofDay(d)
          return (
            <section key={d} aria-label={`Day ${d}`}
              onDragOver={(e) => { e.preventDefault(); setOverDay(d) }}
              onDragLeave={() => setOverDay((o) => (o === d ? null : o))}
              onDrop={(e) => { e.preventDefault(); if (dragId) moveTo(dragId, d); setDragId(null); setOverDay(null) }}
              className={cn("rounded-2xl border bg-white p-4 shadow-sm transition-colors", overDay === d ? "border-emerald-500 bg-emerald-50/50" : "border-stone-200")}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-bold text-stone-900">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-sm text-white">{d}</span>Day {d}
                </h3>
                <span className="text-xs text-stone-500">{list.length} stop{list.length !== 1 ? "s" : ""}{list.length ? ` · ~${dayKm(d).toFixed(1)} km` : ""}</span>
              </div>
              {list.length === 0 && <p className="rounded-xl border-2 border-dashed border-stone-200 px-4 py-6 text-center text-sm text-stone-400">No destinations yet — drag one here or add one.</p>}
              <ol className="space-y-2">
                {list.map((p, i) => {
                  const s = byId.get(p.spotId)
                  if (!s) return null
                  return (
                    <li key={p.spotId} draggable onDragStart={() => setDragId(p.spotId)} onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragId) moveTo(dragId, d, p.spotId); setDragId(null); setOverDay(null) }}
                      aria-label={`${i + 1}. ${s.name}`}
                      className={cn("flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-2 pr-3", dragId === p.spotId && "opacity-50")}>
                      <GripVertical className="h-5 w-5 shrink-0 cursor-grab text-stone-400" aria-hidden />
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{i + 1}</span>
                      <span className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                        {s.coverImage && <Image src={s.coverImage} alt="" fill sizes="56px" className="object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-stone-900">{s.name}</span>
                        {s.category && <span className="text-xs text-stone-500">{s.category.name}</span>}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <button type="button" onClick={() => step(p.spotId, -1)} disabled={i === 0} aria-label={`Move ${s.name} up`} className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"><ChevronUp className="h-4 w-4" /></button>
                        <button type="button" onClick={() => step(p.spotId, 1)} disabled={i === list.length - 1} aria-label={`Move ${s.name} down`} className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"><ChevronDown className="h-4 w-4" /></button>
                        {numberOfDays > 1 && (
                          <select aria-label={`Move ${s.name} to day`} value={d} onChange={(e) => moveTo(p.spotId, Number(e.target.value))} className="ml-1 h-8 rounded-lg border border-stone-200 bg-white px-1.5 text-xs">
                            {days.map((x) => <option key={x} value={x}>Day {x}</option>)}
                          </select>
                        )}
                        <button type="button" onClick={() => onChange(picks.filter((x) => x.spotId !== p.spotId))} aria-label={`Remove ${s.name}`} className="ml-1 rounded p-1 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                      </span>
                    </li>
                  )
                })}
              </ol>
              <button type="button" onClick={() => onAddToDay(d)} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-300 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
                <Plus className="h-4 w-4" />Add Another Destination
              </button>
            </section>
          )
        })}
      </div>

      <div className="sticky bottom-3 z-10 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white/95 p-4 shadow-lg backdrop-blur">
        <Button type="button" variant="outline" className="rounded-xl" onClick={onBack}><ArrowLeft className="mr-1.5 h-4 w-4" />Back to Tourist Spots</Button>
        <Button type="button" disabled={picks.length === 0 || building} onClick={onBuild} className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white">
          {building ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" />Building…</> : <>Continue to Dining, Stay &amp; Activities<ArrowRight className="ml-1.5 h-4 w-4" /></>}
        </Button>
      </div>
    </section>
  )
}
