import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { SpotStatus } from "@/types/spot"

const STATUS_MAP: Record<SpotStatus, { label: string; className: string }> = {
  PUBLISHED: { label: "Published", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  DRAFT: { label: "Draft", className: "bg-amber-100 text-amber-700 border-amber-200" },
  ARCHIVED: { label: "Archived", className: "bg-stone-100 text-stone-600 border-stone-200" },
}

export function SpotStatusBadge({ status }: { status: SpotStatus }) {
  const { label, className } = STATUS_MAP[status]
  return (
    <Badge variant="outline" className={cn("rounded-full text-xs px-2.5", className)}>
      {label}
    </Badge>
  )
}
