"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
import { Search, SlidersHorizontal, Star, Leaf } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { SortOption } from "@/lib/services/tourist-spots.service"

interface FilterItem { id: string; name: string; color?: string }

interface PublicDestinationsFilterProps {
  categories: FilterItem[]
  activeSort?: SortOption
  activeMinRating?: number
  activeFreeOnly?: boolean
}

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

export function PublicDestinationsFilter({
  categories,
  activeSort = "featured",
  activeMinRating,
  activeFreeOnly = false,
}: PublicDestinationsFilterProps) {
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
      router.push(`${pathname}?${p.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const activeCategoryId = searchParams.get("categoryId")

  return (
    <div className="space-y-4">
      {/* Row 1: Search + Sort + Rating */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <Input
            placeholder="Search destinations…"
            className="pl-9 rounded-xl h-10"
            defaultValue={searchParams.get("search") ?? ""}
            onChange={(e) => update({ search: e.target.value || undefined })}
          />
        </div>

        <Select
          value={activeSort}
          onValueChange={(v) => update({ sort: v === "featured" ? undefined : v })}
        >
          <SelectTrigger className="w-full sm:w-44 rounded-xl h-10">
            <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5 text-stone-400" />
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((o: { value: SortOption; label: string }) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={activeMinRating ? String(activeMinRating) : ""}
          onValueChange={(v) => update({ minRating: v || undefined })}
        >
          <SelectTrigger className="w-full sm:w-40 rounded-xl h-10">
            <Star className="h-3.5 w-3.5 mr-1.5 text-amber-400" />
            <SelectValue placeholder="Rating" />
          </SelectTrigger>
          <SelectContent>
            {RATING_OPTIONS.map((o: { value: string; label: string }) => (
              <SelectItem key={o.value} value={o.value || "any"}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Row 2: Category chips + Free toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant="outline"
          className={cn(
            "cursor-pointer rounded-full px-3 py-1.5 text-sm transition-colors h-8",
            !activeCategoryId ? "bg-stone-900 text-white border-stone-900" : "hover:border-stone-400"
          )}
          onClick={() => update({ categoryId: undefined })}
        >
          All
        </Badge>

        {categories.map((cat: FilterItem) => (
          <Badge
            key={cat.id}
            variant="outline"
            className={cn(
              "cursor-pointer rounded-full px-3 py-1.5 text-sm transition-colors h-8",
              activeCategoryId === cat.id ? "text-white border-transparent" : "hover:border-stone-400"
            )}
            style={activeCategoryId === cat.id ? { backgroundColor: cat.color, borderColor: cat.color } : {}}
            onClick={() => update({ categoryId: activeCategoryId === cat.id ? undefined : cat.id })}
          >
            {cat.name}
          </Badge>
        ))}

        <Button
          variant="outline"
          size="sm"
          onClick={() => update({ freeOnly: activeFreeOnly ? undefined : "1" })}
          className={cn(
            "rounded-full h-8 px-3 text-sm gap-1.5 ml-auto",
            activeFreeOnly && "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 hover:border-emerald-700"
          )}
        >
          <Leaf className="h-3.5 w-3.5" />
          Free Entry
        </Button>
      </div>
    </div>
  )
}
