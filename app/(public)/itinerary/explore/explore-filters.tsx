"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

type Opt = readonly (readonly [string, string])[]

/**
 * Explore Other Itineraries filters (#322): no Apply button — the results follow the search (shortly after
 * typing stops), the sort and the filters, and every change keeps the others.
 */
export function ExploreFilters({ sorts, days, travelers, select }: { sorts: Opt; days: Opt; travelers: Opt; select: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const applied = useRef(params.get("q") ?? "")

  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k) }
    p.delete("page")
    router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
  }
  useEffect(() => {
    if (q.trim() === applied.current.trim()) return
    const t = setTimeout(() => { applied.current = q.trim(); go({ q: q.trim() }) }, 350)
    return () => clearTimeout(t)
  })

  return (
    <form role="search" aria-label="Find itineraries" onSubmit={(e) => { e.preventDefault(); applied.current = q.trim(); go({ q: q.trim() }) }}
      className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search itineraries" placeholder="Search itineraries (e.g., waterfalls, resort, nature trip)…" className="h-10 w-full rounded-xl border border-stone-200 pl-9 pr-3 text-sm" />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex">
        <select value={params.get("sort") ?? "used"} onChange={(e) => go({ sort: e.target.value === "used" ? "" : e.target.value })} aria-label="Sort" className={select}>{sorts.map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}</select>
        <select value={params.get("days") ?? ""} onChange={(e) => go({ days: e.target.value })} aria-label="Trip Duration" className={select}>{days.map(([k, l]) => <option key={k} value={k}>Trip Duration: {l}</option>)}</select>
        <select value={params.get("travelers") ?? ""} onChange={(e) => go({ travelers: e.target.value })} aria-label="Travelers" className={select}>{travelers.map(([k, l]) => <option key={k} value={k}>Travelers: {l}</option>)}</select>
      </div>
    </form>
  )
}
