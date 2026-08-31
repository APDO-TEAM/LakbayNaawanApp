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
  buildUrl: (spotId: string | undefined) => string
}

export function SpotFilterSelect({ spots, value, buildUrl }: SpotFilterSelectProps) {
  const router = useRouter()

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
