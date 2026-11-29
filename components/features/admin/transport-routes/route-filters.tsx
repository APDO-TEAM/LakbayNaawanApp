"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

const SELECT = "h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900"

/** #380: search, From Location, To Location and Transport Type — the same on every tab */
export function RouteFilters({ spots, types }: { spots: { id: string; name: string }[]; types: { value: string; label: string }[] }) {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams()
  const [q, setQ] = useState(params.get("search") ?? "")
  const applied = useRef(q)
  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k) }
    p.delete("page")
    router.replace(`${pathname}?${p}`, { scroll: false })
  }
  useEffect(() => {
    if (q === applied.current) return
    const t = setTimeout(() => { applied.current = q; go({ search: q.trim() }) }, 350)
    return () => clearTimeout(t)
  })
  return (
    <div role="search" aria-label="Filter routes" className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
      <label className="relative self-end">
        <span className="sr-only">Search routes</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Search routes (e.g., "Bolyok Spring")' aria-label="Search routes" className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm" />
      </label>
      <label className="text-xs font-medium text-stone-600">From Location
        <select aria-label="From Location" value={params.get("from") ?? ""} onChange={(e) => go({ from: e.target.value })} className={`mt-1 ${SELECT}`}>
          <option value="">All Locations</option>
          {spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">To Location
        <select aria-label="To Location" value={params.get("to") ?? ""} onChange={(e) => go({ to: e.target.value })} className={`mt-1 ${SELECT}`}>
          <option value="">All Locations</option>
          {spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium text-stone-600">Transport Type
        <select aria-label="Transport Type" value={params.get("type") ?? ""} onChange={(e) => go({ type: e.target.value })} className={`mt-1 ${SELECT}`}>
          <option value="">All Transport Types</option>
          {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </label>
    </div>
  )
}
