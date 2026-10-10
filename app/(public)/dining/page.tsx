import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import {
  UtensilsCrossed,
  MapPin,
  Globe,
  Phone,
  Sun,
  Coffee,
  Moon,
  Search,
} from "lucide-react"
import { getDiningEstablishments } from "@/lib/services/dining.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import type { DiningCategory } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining",
  description:
    "Explore dining establishments in Naawan, Misamis Oriental. Find breakfast spots, lunch places, and dinner restaurants.",
}

export const dynamic = "force-dynamic"

const MEAL_CONFIG: Record<DiningCategory, { label: string; icon: typeof Coffee; color: string; bg: string }> = {
  BREAKFAST: { label: "Breakfast", icon: Coffee, color: "text-amber-700", bg: "bg-amber-50 border-amber-200" },
  LUNCH:     { label: "Lunch",     icon: Sun,    color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
  DINNER:    { label: "Dinner",    icon: Moon,   color: "text-indigo-700", bg: "bg-indigo-50 border-indigo-200" },
}

const MEALS: Array<DiningCategory | "ALL"> = ["ALL", "BREAKFAST", "LUNCH", "DINNER"]

interface DiningPageProps {
  searchParams: Promise<{ meal?: string; search?: string; tagId?: string }>
}

type DiningItem = Awaited<ReturnType<typeof getDiningEstablishments>>["establishments"][number]
type DiningTagItem = DiningItem["tags"][number]

export default async function DiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const activeMeal = (params.meal ?? "ALL") as DiningCategory | "ALL"
  const search = params.search
  const activeTagId = params.tagId

  const [{ establishments, total }, tags] = await Promise.all([
    getDiningEstablishments({
      availability: "AVAILABLE",
      meal: activeMeal !== "ALL" ? activeMeal : undefined,
      tagId: activeTagId,
      search,
      pageSize: 50,
    }),
    getDiningTags(),
  ])

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100">
              <UtensilsCrossed className="h-5 w-5 text-orange-600" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">
              Dining in Naawan
            </h1>
          </div>
          <p className="text-base sm:text-lg text-stone-600 mt-2 mb-6">
            {total} dining establishment{total !== 1 ? "s" : ""} — from sunrise carinderias to seaside grills
          </p>

          {/* Search */}
          <form method="GET" className="relative mb-6 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
            <input
              name="search"
              defaultValue={search}
              placeholder="Search dining places…"
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {activeMeal !== "ALL" && (
              <input type="hidden" name="meal" value={activeMeal} />
            )}
            {activeTagId && (
              <input type="hidden" name="tagId" value={activeTagId} />
            )}
          </form>

          {/* Meal filter */}
          <div className="flex flex-wrap gap-2">
            {MEALS.map((meal) => {
              const isActive = activeMeal === meal
              const config = meal !== "ALL" ? MEAL_CONFIG[meal] : null
              const qs = new URLSearchParams()
              if (meal !== "ALL") qs.set("meal", meal)
              if (activeTagId) qs.set("tagId", activeTagId)
              const href = qs.size > 0 ? `/dining?${qs}` : "/dining"
              return (
                <Link
                  key={meal}
                  href={href}
                  className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold border transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-stone-600 border-stone-200 hover:border-emerald-300 hover:text-emerald-700"
                  }`}
                >
                  {config && <config.icon className="h-3.5 w-3.5" />}
                  {meal === "ALL" ? "All" : config?.label}
                </Link>
              )
            })}
          </div>

          {/* Dietary / food-type tag filter */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              <Link
                href={activeMeal !== "ALL" ? `/dining?meal=${activeMeal}` : "/dining"}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                  !activeTagId
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                }`}
              >
                All Cuisines
              </Link>
              {tags.map((tag) => {
                const qs = new URLSearchParams()
                if (activeMeal !== "ALL") qs.set("meal", activeMeal)
                qs.set("tagId", tag.id)
                return (
                  <Link
                    key={tag.id}
                    href={`/dining?${qs}`}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                      activeTagId === tag.id
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                    }`}
                  >
                    {tag.name}
                  </Link>
                )
              })}
            </div>
          )}

          <p className="text-xs text-stone-400 mt-4">
            Meal costs are not included in AI-generated itinerary budgets — prices shown are estimates per person.
          </p>
        </div>
      </div>

      {/* Grid */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {establishments.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No dining places found"
            description="Try adjusting your search or filter. More establishments are being added regularly."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {establishments.map((place: DiningItem) => {
              const meals = place.recommendedMeals as DiningCategory[]
              const hasLinksRow = place.googleMapsUrl || place.facebookUrl || place.contactPhone
              return (
                <div
                  key={place.id}
                  className="group bg-white rounded-2xl border border-stone-100 overflow-hidden hover:shadow-md hover:border-stone-200 transition-all"
                >
                  {/* Entire card body is one link to the detail page — the links
                      row below is deliberately kept outside this <Link> since
                      nesting <a> inside <a> is invalid HTML and breaks on render. */}
                  <Link href={`/dining/${place.slug}`} className="block">
                    {/* Cover image */}
                    <div className="relative h-40 bg-stone-100 overflow-hidden">
                      {place.coverImage ? (
                        <Image
                          src={place.coverImage}
                          alt={place.name}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-orange-50">
                          <UtensilsCrossed className="h-10 w-10 text-orange-200" />
                        </div>
                      )}
                      {/* Meal badges */}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {meals.map((meal) => {
                          const config = MEAL_CONFIG[meal]
                          const MealIcon = config.icon
                          return (
                            <span key={meal} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${config.bg} ${config.color}`}>
                              <MealIcon className="h-3 w-3" />
                              {config.label}
                            </span>
                          )
                        })}
                      </div>
                      {/* Price range */}
                      {place.priceMin != null && place.priceMax != null && (
                        <div className="absolute top-3 right-3">
                          <span className="inline-flex items-center rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white">
                            ₱{place.priceMin}–₱{place.priceMax}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className={hasLinksRow ? "p-4 pb-0" : "p-4"}>
                      <h3 className="font-bold text-stone-900 text-base leading-tight mb-1 group-hover:text-emerald-700 transition-colors">
                        {place.name}
                      </h3>
                      <p className="text-sm text-stone-500 line-clamp-2 mb-1">{place.shortDesc}</p>
                      {place.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-1">
                          {place.tags.map((tag: DiningTagItem) => (
                            <span key={tag.id} className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                      {place.priceMin != null && place.priceMax != null && (
                        <p className="text-xs text-stone-500 mb-2">
                          ₱{place.priceMin} – ₱{place.priceMax} <span className="text-stone-400">per person</span>
                        </p>
                      )}

                      {/* Location */}
                      <div className="flex items-start gap-1.5 text-xs text-stone-500 mb-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-stone-400" />
                        <span>{place.barangay ? `${place.barangay}, ` : ""}{place.address}</span>
                      </div>

                      {(place.openingTime || place.avgWaitMinutes != null) && (
                        <p className="text-xs text-stone-500 mb-2">
                          {place.openingTime && place.closingTime && (
                            <span>{place.openingTime} – {place.closingTime}</span>
                          )}
                          {place.openingTime && place.avgWaitMinutes != null && <span> · </span>}
                          {place.avgWaitMinutes != null && (
                            <span>~{place.avgWaitMinutes} min wait</span>
                          )}
                        </p>
                      )}
                    </div>
                  </Link>

                  {/* Links row — sits outside the card <Link> above so these
                      <a> tags don't end up nested inside another <a>. */}
                  {hasLinksRow && (
                    <div className="flex items-center gap-2 flex-wrap px-4 pt-3 pb-4 mt-3 border-t border-stone-100">
                      {place.googleMapsUrl && (
                        <a
                          href={place.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        >
                          <MapPin className="h-3 w-3" />
                          View on Map
                        </a>
                      )}
                      {place.facebookUrl && (
                        <a
                          href={place.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                        >
                          <Globe className="h-3 w-3" />
                          Facebook Page
                        </a>
                      )}
                      {place.contactPhone && (
                        <a
                          href={`tel:${place.contactPhone}`}
                          className="flex items-center gap-1.5 rounded-lg bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors"
                        >
                          <Phone className="h-3 w-3" />
                          Call
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
