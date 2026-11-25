"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { Search, ArrowRight, Star, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { FilterSelect } from "@/components/shared/filter-select"
import type { SortOption } from "@/lib/services/tourist-spots.service"

interface FilterItem { id: string; name: string; color?: string; icon?: string | null }

export const SORT_OPTIONS: { value: string; label: string }[] = [
  // Most Visited is the default order (#247); Featured is gone
  { value: "", label: "Most Visited" },
  { value: "rating", label: "Highest Rated" },
  { value: "newest", label: "Newest" },
  { value: "budget", label: "Budget Friendly" },
]

const RATING_OPTIONS = [
  { value: "", label: "Rating" },
  { value: "4", label: "4★ & above" },
  { value: "3", label: "3★ & above" },
]

function useUpdateParams() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const update = useCallback(
    (updates: Record<string, string | undefined>) => {
      const p = new URLSearchParams(searchParams.toString())
      Object.entries(updates).forEach(([k, v]) => {
        if (!v) p.delete(k)
        else p.set(k, v)
      })
      p.delete("page")
      router.push(p.size ? `${pathname}?${p}` : pathname)
    },
    [router, pathname, searchParams]
  )
  return { update, searchParams }
}

/** Hero search pill + Sort and Rating dropdowns (Revision Report v2 §9.1 concept). */
export function DestinationsSearch({ activeMinRating, activeSort = "visits" }: { activeMinRating?: number; activeSort?: SortOption }) {
  const { update, searchParams } = useUpdateParams()
  const applied = searchParams.get("search") ?? ""
  const [q, setQ] = useState(applied)
  const latest = useRef(applied)
  // #312: the search applies as you type (shortly after you stop), so sorting, the view and the other
  // filters always keep it — before, a search typed without pressing Enter was dropped by them
  useEffect(() => {
    const term = q.trim()
    if (term === latest.current.trim()) return
    const t = setTimeout(() => { latest.current = term; update({ search: term || undefined }) }, 350)
    return () => clearTimeout(t)
  }, [q, update])
  return (
    <div className="flex flex-col lg:flex-row gap-3 max-w-5xl">
      <form
        role="search"
        className="relative flex-1"
        onSubmit={(e) => {
          e.preventDefault()
          latest.current = q.trim()
          update({ search: q.trim() || undefined })
        }}
      >
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-stone-500" />
        <input
          name="search"
          aria-label="Search destinations"
          placeholder="Search tourist spots, beaches, waterfalls…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-12 w-full rounded-full border-0 bg-white pl-12 pr-14 text-sm text-stone-900 shadow-lg placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <button type="submit" aria-label="Search" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-white hover:bg-emerald-800">
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <FilterSelect param="sort" label="Sort by" value={activeSort === "visits" ? "" : activeSort} options={SORT_OPTIONS}
        icon={<SlidersHorizontal className="h-4 w-4 text-stone-600" />} className="lg:w-44" />
      <FilterSelect param="minRating" label="Minimum rating" value={activeMinRating ? String(activeMinRating) : ""} options={RATING_OPTIONS}
        icon={<Star className="h-4 w-4 text-amber-400" />} className="lg:w-40" />
    </div>
  )
}

/** Text-only category chips, plus Free Entry (Revision Report v3 §2.2). */
export function CategoryChips({ categories, activeFreeOnly = false }: { categories: FilterItem[]; activeFreeOnly?: boolean }) {
  const { update, searchParams } = useUpdateParams()
  const activeCategoryId = searchParams.get("categoryId")
  const chip = "shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors"
  return (
    <nav aria-label="Destination categories" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto py-1">
      <button type="button" onClick={() => update({ categoryId: undefined })} aria-pressed={!activeCategoryId}
        className={cn(chip, "px-5", !activeCategoryId ? "bg-emerald-800 text-white" : "bg-white text-stone-800 hover:text-emerald-700")}>
        All
      </button>
      {categories.map((cat) => {
        const on = activeCategoryId === cat.id
        return (
          <button key={cat.id} type="button" aria-pressed={on} onClick={() => update({ categoryId: on ? undefined : cat.id })}
            className={cn(chip, on ? "text-white" : "bg-white text-stone-800 hover:text-emerald-700")}
            style={on ? { backgroundColor: cat.color } : undefined}>
            {cat.name}
          </button>
        )
      })}
      <button type="button" aria-pressed={activeFreeOnly} onClick={() => update({ freeOnly: activeFreeOnly ? undefined : "1" })}
        className={cn(chip, "sm:ml-auto", activeFreeOnly ? "bg-emerald-600 text-white" : "bg-white text-stone-800 hover:text-emerald-700")}>
        Free Entry
      </button>
    </nav>
  )
}

export function SortSelect({ activeSort = "visits" }: { activeSort?: SortOption }) {
  return <FilterSelect param="sort" label="Sort by" prefix="Sort by:" value={activeSort === "visits" ? "" : activeSort} options={SORT_OPTIONS} className="h-10 w-56" />
}
