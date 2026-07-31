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
  Sunset,
  Moon,
  Search,
} from "lucide-react"
import { getDiningEstablishments } from "@/lib/services/dining.service"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import type { DiningCategory, DiningPriceRange } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining",
  description:
    "Explore dining establishments in Naawan, Misamis Oriental. Find breakfast spots, lunch places, dinner restaurants, and all-day eateries.",
}

export const dynamic = "force-dynamic"

const CATEGORY_CONFIG: Record<DiningCategory, { label: string; icon: typeof Coffee; color: string; bg: string }> = {
  BREAKFAST: { label: "Breakfast", icon: Coffee, color: "text-amber-700", bg: "bg-amber-50 border-amber-200" },
  LUNCH:     { label: "Lunch",     icon: Sun,    color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
  DINNER:    { label: "Dinner",    icon: Moon,   color: "text-indigo-700", bg: "bg-indigo-50 border-indigo-200" },
  ALL_DAY:   { label: "All Day",   icon: Sunset, color: "text-sky-700",    bg: "bg-sky-50 border-sky-200" },
}

const PRICE_LABELS: Record<DiningPriceRange, string> = {
  BUDGET: "₱ Budget",
  MID: "₱₱ Mid-range",
  HIGH: "₱₱₱ Upscale",
}

const CATEGORIES: Array<DiningCategory | "ALL"> = ["ALL", "BREAKFAST", "LUNCH", "DINNER", "ALL_DAY"]

interface DiningPageProps {
  searchParams: Promise<{ category?: string; search?: string }>
}

type DiningItem = Awaited<ReturnType<typeof getDiningEstablishments>>["establishments"][number]

export default async function DiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const activeCategory = (params.category ?? "ALL") as DiningCategory | "ALL"
  const search = params.search

  const { establishments, total } = await getDiningEstablishments({
    availability: "AVAILABLE",
    category: activeCategory !== "ALL" ? activeCategory : undefined,
    search,
    pageSize: 50,
  })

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
            {activeCategory !== "ALL" && (
              <input type="hidden" name="category" value={activeCategory} />
            )}
          </form>

          {/* Category filter */}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat
              const config = cat !== "ALL" ? CATEGORY_CONFIG[cat] : null
              const href = cat === "ALL" ? "/dining" : `/dining?category=${cat}`
              return (
                <Link
                  key={cat}
                  href={href}
                  className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold border transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-stone-600 border-stone-200 hover:border-emerald-300 hover:text-emerald-700"
                  }`}
                >
                  {config && <config.icon className="h-3.5 w-3.5" />}
                  {cat === "ALL" ? "All" : config?.label}
                </Link>
              )
            })}
          </div>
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
              const catConfig = CATEGORY_CONFIG[place.category]
              const CatIcon = catConfig.icon
              return (
                <div
                  key={place.id}
                  className="bg-white rounded-2xl border border-stone-100 overflow-hidden hover:shadow-md hover:border-stone-200 transition-all"
                >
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
                    {/* Category badge */}
                    <div className="absolute top-3 left-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${catConfig.bg} ${catConfig.color}`}>
                        <CatIcon className="h-3 w-3" />
                        {catConfig.label}
                      </span>
                    </div>
                    {/* Price badge */}
                    <div className="absolute top-3 right-3">
                      <span className="inline-flex items-center rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {PRICE_LABELS[place.priceRange]}
                      </span>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="p-4">
                    <h3 className="font-bold text-stone-900 text-base leading-tight mb-1">{place.name}</h3>
                    <p className="text-sm text-stone-500 line-clamp-2 mb-3">{place.shortDesc}</p>

                    {/* Location */}
                    <div className="flex items-start gap-1.5 text-xs text-stone-500 mb-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-stone-400" />
                      <span>{place.barangay ? `${place.barangay}, ` : ""}{place.address}</span>
                    </div>

                    {/* Links row */}
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-stone-100">
                      {place.facebookUrl && (
                        <a
                          href={place.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                        >
                          <Globe className="h-3 w-3" />
                          Facebook
                        </a>
                      )}
                      {place.contactPhone && (
                        <a
                          href={`tel:${place.contactPhone}`}
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        >
                          <Phone className="h-3 w-3" />
                          Call
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
