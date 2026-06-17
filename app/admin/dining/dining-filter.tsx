"use client"

import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useCallback } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export function DiningFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value && value !== "ALL") {
        params.set(key, value)
      } else {
        params.delete(key)
      }
      params.delete("page")
      router.push(`${pathname}?${params.toString()}`)
    },
    [pathname, router, searchParams]
  )

  return (
    <div className="flex flex-col sm:flex-row gap-3 mb-6">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <Input
          placeholder="Search dining places…"
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => updateParam("search", e.target.value)}
          className="pl-9 rounded-xl"
        />
      </div>

      <Select
        defaultValue={searchParams.get("category") ?? "ALL"}
        onValueChange={(v) => updateParam("category", v)}
      >
        <SelectTrigger className="w-full sm:w-[160px] rounded-xl">
          <SelectValue placeholder="All Categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Categories</SelectItem>
          <SelectItem value="BREAKFAST">Breakfast</SelectItem>
          <SelectItem value="LUNCH">Lunch</SelectItem>
          <SelectItem value="DINNER">Dinner</SelectItem>
          <SelectItem value="ALL_DAY">All Day</SelectItem>
        </SelectContent>
      </Select>

      <Select
        defaultValue={searchParams.get("priceRange") ?? "ALL"}
        onValueChange={(v) => updateParam("priceRange", v)}
      >
        <SelectTrigger className="w-full sm:w-[160px] rounded-xl">
          <SelectValue placeholder="All Prices" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Prices</SelectItem>
          <SelectItem value="BUDGET">Budget</SelectItem>
          <SelectItem value="MID">Mid-range</SelectItem>
          <SelectItem value="HIGH">High-end</SelectItem>
        </SelectContent>
      </Select>

      <Select
        defaultValue={searchParams.get("availability") ?? "ALL"}
        onValueChange={(v) => updateParam("availability", v)}
      >
        <SelectTrigger className="w-full sm:w-[170px] rounded-xl">
          <SelectValue placeholder="All Statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Statuses</SelectItem>
          <SelectItem value="AVAILABLE">Available</SelectItem>
          <SelectItem value="NOT_AVAILABLE">Not Available</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
