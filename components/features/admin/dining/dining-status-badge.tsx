import { Badge } from "@/components/ui/badge"
import type { DiningAvailability, DiningCategory, DiningPriceRange } from "@prisma/client"

interface DiningAvailabilityBadgeProps {
  availability: DiningAvailability
}

export function DiningAvailabilityBadge({ availability }: DiningAvailabilityBadgeProps) {
  const isAvailable = availability === "AVAILABLE"
  return (
    <Badge
      variant="outline"
      className={`rounded-full text-xs ${
        isAvailable
          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
          : "bg-red-100 text-red-700 border-red-200"
      }`}
    >
      {isAvailable ? "Available" : "Not Available"}
    </Badge>
  )
}

interface DiningCategoryBadgeProps {
  category: DiningCategory
}

const CATEGORY_CONFIG: Record<DiningCategory, { label: string; className: string }> = {
  BREAKFAST: { label: "Breakfast", className: "bg-amber-100 text-amber-700 border-amber-200" },
  LUNCH: { label: "Lunch", className: "bg-orange-100 text-orange-700 border-orange-200" },
  DINNER: { label: "Dinner", className: "bg-violet-100 text-violet-700 border-violet-200" },
  ALL_DAY: { label: "All Day", className: "bg-blue-100 text-blue-700 border-blue-200" },
}

export function DiningCategoryBadge({ category }: DiningCategoryBadgeProps) {
  const config = CATEGORY_CONFIG[category]
  return (
    <Badge variant="outline" className={`rounded-full text-xs ${config.className}`}>
      {config.label}
    </Badge>
  )
}

interface DiningPriceBadgeProps {
  priceRange: DiningPriceRange
}

const PRICE_CONFIG: Record<DiningPriceRange, { label: string; className: string }> = {
  BUDGET: { label: "Budget", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  MID: { label: "Mid-range", className: "bg-sky-100 text-sky-700 border-sky-200" },
  HIGH: { label: "High-end", className: "bg-rose-100 text-rose-700 border-rose-200" },
}

export function DiningPriceBadge({ priceRange }: DiningPriceBadgeProps) {
  const config = PRICE_CONFIG[priceRange]
  return (
    <Badge variant="outline" className={`rounded-full text-xs ${config.className}`}>
      {config.label}
    </Badge>
  )
}
