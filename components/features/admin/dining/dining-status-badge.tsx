import { Badge } from "@/components/ui/badge"
import type { DiningStatus } from "@prisma/client"

interface DiningStatusBadgeProps {
  status: DiningStatus
}

const STATUS_CONFIG = {
  ACTIVE: {
    label: "Active",
    className: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  INACTIVE: {
    label: "Inactive",
    className: "bg-stone-100 text-stone-600 border-stone-200",
  },
  TEMPORARILY_CLOSED: {
    label: "Temp. Closed",
    className: "bg-amber-100 text-amber-700 border-amber-200",
  },
} as const

export function DiningStatusBadge({ status }: DiningStatusBadgeProps) {
  const config = STATUS_CONFIG[status]
  return (
    <Badge variant="outline" className={`rounded-full text-xs ${config.className}`}>
      {config.label}
    </Badge>
  )
}
