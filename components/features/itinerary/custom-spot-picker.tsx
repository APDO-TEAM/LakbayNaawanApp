"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Plus, Check, MapPin, ArrowRight, ArrowLeft, Star, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"

export interface PlanSpot {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  barangay: string | null
  lat: number
  lng: number
  adultFee: number | null
  entryFee: number | null
  rating: number
  category: { name: string; color: string } | null
}

/** One chosen destination on a day; order is its position in that day. */
export interface PlanPick { spotId: string; dayNumber: number }

const FILTERS = ["All", "Beach", "Waterfall", "Mountain", "Nature", "Cultural", "Adventure"]

/**
 * Step 2 — Select Tourist Spots (Revision Report v3 §4.2): simple filters, cards with
 * View Details and + Add (asks only which day), the selected count and Continue.
 */
export function CustomSpotPicker({ spots, numberOfDays, picks, onChange, onBack, onContinue, focusDay }: {
  spots: PlanSpot[]
  numberOfDays: number
  picks: PlanPick[]
  onChange: (picks: PlanPick[]) => void
  onBack: () => void
  onContinue: () => void
  /** Set by "+ Add Another Destination" on a day: + Add then goes straight to that day. */
  focusDay?: number | null
}) {
  const [filter, setFilter] = useState("All")
  const [askDayFor, setAskDayFor] = useState<string | null>(null)
  const categories = new Set(spots.map((s) => s.category?.name).filter(Boolean))
  const filters = FILTERS.filter((f) => f === "All" || categories.has(f))
  const shown = filter === "All" ? spots : spots.filter((s) => s.category?.name === filter)
  const pickOf = (id: string) => picks.find((p) => p.spotId === id)

  function add(spotId: string, dayNumber: number) {
    setAskDayFor(null)
    onChange([...picks.filter((p) => p.spotId !== spotId), { spotId, dayNumber }])
  }

  return (
    <section aria-label="Select Tourist Spots" className="space-y-5">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-sm">
        <h2 className="text-lg font-bold text-stone-900">Step 2: Select Tourist Spots</h2>
        <p className="text-sm text-stone-500 mt-0.5">
          Tap <strong>+ Add</strong> and pick the day{focusDay ? ` (adding to Day ${focusDay})` : ""}. You can set times and order in the next step.
        </p>
        <nav aria-label="Tourist spot filters" className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={cn("shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors",
                filter === f ? "border-emerald-700 bg-emerald-700 text-white" : "border-emerald-200 bg-white text-stone-800 hover:bg-emerald-50")}>
              {f === "All" ? "All" : f}
            </button>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((s) => {
          const pick = pickOf(s.id)
          const fee = s.adultFee ?? s.entryFee
          return (
            <article key={s.id} aria-label={s.name} className={cn("flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm", pick ? "border-emerald-500 ring-2 ring-emerald-200" : "border-stone-200")}>
              <div className="relative h-40 bg-stone-100">
                {s.coverImage && <Image src={s.coverImage} alt={s.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />}
                {s.category && <span className="absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: s.category.color }}>{s.category.name}</span>}
                {pick && <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white"><Check className="h-3.5 w-3.5" />Day {pick.dayNumber}</span>}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-bold text-stone-900">{s.name}</h3>
                <p className="mt-0.5 flex items-center gap-3 text-xs text-stone-500">
                  {s.barangay && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{s.barangay}</span>}
                  {s.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{s.rating.toFixed(1)}</span>}
                  <span>{fee ? formatCurrency(fee) : "Free Entrance"}</span>
                </p>
                <p className="mt-2 line-clamp-2 text-sm text-stone-600">{s.shortDesc}</p>
                {askDayFor === s.id ? (
                  <div role="group" aria-label={`Add ${s.name} to which day?`} className="mt-3 rounded-xl bg-emerald-50 p-3">
                    <p className="mb-2 text-xs font-semibold text-emerald-900">Add to which day?</p>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: numberOfDays }, (_, i) => i + 1).map((d) => (
                        <button key={d} type="button" onClick={() => add(s.id, d)} className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white">Day {d}</button>
                      ))}
                      <button type="button" onClick={() => setAskDayFor(null)} className="px-2 text-xs text-stone-500 hover:underline">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                    <Link href={`/destinations/${s.slug}`} target="_blank" className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">
                      View Details<ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    {pick ? (
                      <button type="button" onClick={() => onChange(picks.filter((p) => p.spotId !== s.id))} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">Remove</button>
                    ) : (
                      <button type="button" onClick={() => (focusDay ? add(s.id, focusDay) : numberOfDays === 1 ? add(s.id, 1) : setAskDayFor(s.id))} aria-label={`Add ${s.name}`}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
                        <Plus className="h-4 w-4" />Add
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <div className="sticky bottom-3 z-10 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white/95 p-4 shadow-lg backdrop-blur">
        <Button type="button" variant="outline" className="rounded-xl" onClick={onBack}><ArrowLeft className="mr-1.5 h-4 w-4" />Back</Button>
        <p role="status" className="text-sm font-semibold text-stone-800">{picks.length} tourist spot{picks.length !== 1 ? "s" : ""} selected</p>
        <Button type="button" disabled={picks.length === 0} onClick={onContinue} className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white">
          Continue<ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </div>
    </section>
  )
}
