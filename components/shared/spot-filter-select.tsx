"use client"

import { useRouter } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface SpotFilterSelectProps {
  spots: { id: string; name: string }[]
  value: string
  // Plain data, not a closure — a function prop from a Server Component
  // parent can't cross the RSC boundary into this Client Component.
  basePath: string
  params: Record<string, string | undefined>
}

export function SpotFilterSelect({ spots, value, basePath, params }: SpotFilterSelectProps) {
  const router = useRouter()

  function buildUrl(spotId: string | undefined) {
    const p = new URLSearchParams()
    Object.entries({ ...params, spot: spotId, page: "1" }).forEach(([k, v]) => {
      if (v) p.set(k, v)
    })
    return `${basePath}?${p.toString()}`
  }

  return (
    <Select
      value={value}
      onValueChange={(v) => router.push(buildUrl(v === "ALL" ? undefined : v))}
    >
      <SelectTrigger className="w-full sm:w-64">
        <SelectValue placeholder="Filter by tourist spot" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">All Tourist Spots</SelectItem>
        {spots.map((spot) => (
          <SelectItem key={spot.id} value={spot.id}>
            {spot.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
