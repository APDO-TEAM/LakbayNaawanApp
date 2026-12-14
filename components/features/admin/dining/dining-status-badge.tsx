import { Badge } from "@/components/ui/badge"
import { DINING_MEAL_LABELS } from "@/lib/validations/dining.schema"
import type { DiningAvailability, DiningCategory } from "@prisma/client"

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

interface DiningMealBadgesProps {
  meals: DiningCategory[]
}

const MEAL_CONFIG: Record<DiningCategory, { className: string }> = {
  BREAKFAST: { className: "bg-amber-100 text-amber-700 border-amber-200" },
  LUNCH: { className: "bg-orange-100 text-orange-700 border-orange-200" },
  DINNER: { className: "bg-violet-100 text-violet-700 border-violet-200" },
}

export function DiningMealBadges({ meals }: DiningMealBadgesProps) {
  if (meals.length === 0) return <span className="text-xs text-stone-400">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {meals.map((meal) => (
        <Badge key={meal} variant="outline" className={`rounded-full text-xs ${MEAL_CONFIG[meal].className}`}>
          {DINING_MEAL_LABELS[meal]}
        </Badge>
      ))}
    </div>
  )
}

interface DiningPriceRangeProps {
  priceMin: number | null
  priceMax: number | null
}

export function DiningPriceRangeText({ priceMin, priceMax }: DiningPriceRangeProps) {
  if (priceMin == null || priceMax == null) return <span className="text-xs text-stone-400">—</span>
  return (
    <span className="text-xs font-medium text-stone-700">
      ₱{priceMin}–₱{priceMax} <span className="text-stone-400 font-normal">/ person</span>
    </span>
  )
}
