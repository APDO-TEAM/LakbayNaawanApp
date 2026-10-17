"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
import { Search, ArrowRight, Star, Leaf, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import type { SortOption } from "@/lib/services/tourist-spots.service"

interface FilterItem { id: string; name: string; color?: string }

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "rating",   label: "Highest Rated" },
  { value: "visits",   label: "Most Visited" },
  { value: "newest",   label: "Newest" },
  { value: "budget",   label: "Budget Friendly" },
]

const RATING_OPTIONS = [
  { value: "",  label: "Any rating" },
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

const selectCls = "h-12 rounded-2xl border-0 bg-white px-4 text-sm font-medium text-stone-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"

/** Hero search: text + rating (Revision Report v2 §9.1). */
export function DestinationsSearch({ activeMinRating }: { activeMinRating?: number }) {
  const { update, searchParams } = useUpdateParams()
  return (
    <div className="flex flex-col lg:flex-row gap-3 max-w-4xl">
      <form
        role="search"
        className="relative flex-1"
        onSubmit={(e) => {
          e.preventDefault()
          const q = new FormData(e.currentTarget).get("search")?.toString().trim()
          update({ search: q || undefined })
        }}
      >
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <input
          name="search"
          aria-label="Search destinations"
          placeholder="Search destinations, beaches, waterfalls…"
          defaultValue={searchParams.get("search") ?? ""}
          className="h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-14 text-sm text-stone-900 shadow-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <button type="submit" aria-label="Search" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700">
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <label className="relative">
        <span className="sr-only">Minimum rating</span>
        <Star className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 fill-amber-400 text-amber-400" />
        <select
          aria-label="Minimum rating"
          value={activeMinRating ? String(activeMinRating) : ""}
          onChange={(e) => update({ minRating: e.target.value || undefined })}
          className={cn(selectCls, "w-full lg:w-48 pl-10")}
        >
          {RATING_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
    </div>
  )
}

/** Category chips + Free Entry, below the hero. */
export function CategoryChips({ categories, activeFreeOnly = false }: { categories: FilterItem[]; activeFreeOnly?: boolean }) {
  const { update, searchParams } = useUpdateParams()
  const activeCategoryId = searchParams.get("categoryId")
  const chip = "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
  return (
    <nav aria-label="Destination categories" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto pb-1">
      <button type="button" onClick={() => update({ categoryId: undefined })} aria-pressed={!activeCategoryId}
        className={cn(chip, !activeCategoryId ? "bg-emerald-700 text-white shadow-sm" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
        All
      </button>
      {categories.map((cat) => {
        const on = activeCategoryId === cat.id
        return (
          <button key={cat.id} type="button" aria-pressed={on} onClick={() => update({ categoryId: on ? undefined : cat.id })}
            className={cn(chip, "inline-flex items-center gap-2", on ? "text-white shadow-sm" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}
            style={on ? { backgroundColor: cat.color } : undefined}>
            {!on && <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />}
            {cat.name}
          </button>
        )
      })}
      <button type="button" aria-pressed={activeFreeOnly} onClick={() => update({ freeOnly: activeFreeOnly ? undefined : "1" })}
        className={cn(chip, "inline-flex items-center gap-1.5 sm:ml-auto", activeFreeOnly ? "bg-emerald-600 text-white" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
        <Leaf className="h-3.5 w-3.5" />Free Entry
      </button>
    </nav>
  )
}

export function SortSelect({ activeSort = "featured" }: { activeSort?: SortOption }) {
  const { update } = useUpdateParams()
  return (
    <label className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm">
      <SlidersHorizontal className="h-3.5 w-3.5 text-stone-400" />
      <span className="text-stone-500">Sort by:</span>
      <select aria-label="Sort by" value={activeSort} onChange={(e) => update({ sort: e.target.value === "featured" ? undefined : e.target.value })}
        className="bg-transparent font-medium text-stone-800 focus:outline-none">
        {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}
