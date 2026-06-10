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
          placeholder="Search dining establishments…"
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => updateParam("search", e.target.value)}
          className="pl-9 rounded-xl"
        />
      </div>

      <Select
        defaultValue={searchParams.get("status") ?? "ALL"}
        onValueChange={(v) => updateParam("status", v)}
      >
        <SelectTrigger className="w-full sm:w-[180px] rounded-xl">
          <SelectValue placeholder="All Statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Statuses</SelectItem>
          <SelectItem value="ACTIVE">Active</SelectItem>
          <SelectItem value="INACTIVE">Inactive</SelectItem>
          <SelectItem value="TEMPORARILY_CLOSED">Temporarily Closed</SelectItem>
        </SelectContent>
      </Select>

      <Select
        defaultValue={searchParams.get("mealType") ?? "ALL"}
        onValueChange={(v) => updateParam("mealType", v)}
      >
        <SelectTrigger className="w-full sm:w-[180px] rounded-xl">
          <SelectValue placeholder="All Meal Types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Meal Types</SelectItem>
          <SelectItem value="BREAKFAST">Breakfast</SelectItem>
          <SelectItem value="LUNCH">Lunch</SelectItem>
          <SelectItem value="DINNER">Dinner</SelectItem>
          <SelectItem value="ALL_DAY">All Day</SelectItem>
          <SelectItem value="SNACKS">Snacks</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
