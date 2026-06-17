import { Badge } from "@/components/ui/badge"
import type { DriverAvailability } from "@prisma/client"

interface DriverAvailabilityBadgeProps {
  availability: DriverAvailability
}

const CONFIG: Record<DriverAvailability, { label: string; className: string }> = {
  AVAILABLE: { label: "Available", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  BOOKED: { label: "Booked", className: "bg-amber-100 text-amber-700 border-amber-200" },
  INACTIVE: { label: "Inactive", className: "bg-stone-100 text-stone-500 border-stone-200" },
}

export function DriverAvailabilityBadge({ availability }: DriverAvailabilityBadgeProps) {
  const config = CONFIG[availability]
  return (
    <Badge variant="outline" className={`rounded-full text-xs ${config.className}`}>
      {config.label}
    </Badge>
  )
}
