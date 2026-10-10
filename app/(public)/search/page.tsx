import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { redirect } from "next/navigation"
import {
  Search,
  MapPin,
  UtensilsCrossed,
  Hotel,
  Sparkles,
  Star,
  Banknote,
  Clock,
} from "lucide-react"
import { searchAll } from "@/lib/services/search.service"
import type {
  SearchDestination,
  SearchDining,
  SearchAccommodation,
  SearchActivity,
} from "@/lib/services/search.service"
import { DestinationCard } from "@/components/shared/destination-card"
import { EmptyState } from "@/components/shared/empty-state"
import { formatCurrency } from "@/lib/utils/format"
import type { TouristSpotCard } from "@/types"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams
  return {
    title: q ? `Search results for "${q}"` : "Search",
    description: "Search destinations, dining, accommodations, and activities in Naawan, Misamis Oriental.",
  }
}

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams
  const query = (q ?? "").trim()

  // Flow: Enter Search → Click Explore → Display Relevant Results. An empty
  // query has nothing to search for, so it sends the visitor to the full
  // Destinations browse page instead of showing a blank results page.
  if (!query) {
    redirect("/destinations")
  }

  const results = await searchAll(query)

  const destinationCards: TouristSpotCard[] = results.destinations.map((s: SearchDestination) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    shortDesc: s.shortDesc,
    coverImage: s.coverImage,
    address: s.address,
    barangay: s.barangay,
    entryFee: s.adultFee ?? s.entryFee,
    rating: s.rating,
    reviewCount: s.reviewCount,
    visitCount: s.visitCount,
    status: s.status as TouristSpotCard["status"],
    category: s.category
      ? { id: s.category.id, name: s.category.name, icon: s.category.icon, color: s.category.color }
      : null,
    isCertified: s.isCertified,
  }))

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100">
              <Search className="h-5 w-5 text-emerald-600" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
              Search results for &ldquo;{query}&rdquo;
            </h1>
          </div>
          <p className="text-base text-stone-600 mt-2">
            {results.total} result{results.total !== 1 ? "s" : ""} across destinations, dining, accommodations, and activities
          </p>

          {/* Lets the visitor refine their search from the results page too */}
          <form action="/search" method="GET" className="relative mt-6 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Where do you want to go?"
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </form>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {results.total === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching places found. Try another search."
            description="Try a different keyword, or browse destinations, dining, accommodations, and activities directly."
          />
        ) : (
          <>
            {destinationCards.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-stone-900 mb-5">
                  <MapPin className="h-5 w-5 text-emerald-600" />
                  Destinations
                  <span className="text-base font-normal text-stone-400">({destinationCards.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {destinationCards.map((spot) => (
                    <DestinationCard key={spot.id} spot={spot} />
                  ))}
                </div>
              </section>
            )}

            {results.dining.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-stone-900 mb-5">
                  <UtensilsCrossed className="h-5 w-5 text-orange-600" />
                  Dining
                  <span className="text-base font-normal text-stone-400">({results.dining.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {results.dining.map((place: SearchDining) => (
                    <Link
                      key={place.id}
                      href={`/dining/${place.slug}`}
                      className="group rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm hover:shadow-md transition-all duration-200 block"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
                        {place.coverImage ? (
                          <Image
                            src={place.coverImage}
                            alt={place.name}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-orange-50">
                            <UtensilsCrossed className="h-10 w-10 text-orange-200" />
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1.5">{place.name}</h3>
                        <p className="text-sm text-stone-500 line-clamp-2 mb-3">{place.shortDesc}</p>
                        <div className="flex items-center justify-between text-sm text-stone-500">
                          <div className="flex items-center gap-1.5">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            <span className="font-semibold text-stone-700">{place.rating.toFixed(1)}</span>
                            <span>({place.reviewCount})</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate ml-2">
                            <MapPin className="h-4 w-4 shrink-0" />
                            <span className="truncate">{place.barangay ?? place.address}</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {results.accommodations.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-stone-900 mb-5">
                  <Hotel className="h-5 w-5 text-sky-600" />
                  Accommodations
                  <span className="text-base font-normal text-stone-400">({results.accommodations.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {results.accommodations.map((place: SearchAccommodation) => {
                    const minPrice = place.roomTypes.length > 0
                      ? Math.min(...place.roomTypes.map((r) => r.pricePerNight))
                      : null
                    return (
                      <Link
                        key={place.id}
                        href={`/accommodations/${place.slug}`}
                        className="group rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm hover:shadow-md transition-all duration-200 block"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
                          {place.coverImage ? (
                            <Image
                              src={place.coverImage}
                              alt={place.name}
                              fill
                              className="object-cover group-hover:scale-105 transition-transform duration-300"
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center bg-sky-50">
                              <Hotel className="h-10 w-10 text-sky-200" />
                            </div>
                          )}
                          {minPrice != null && (
                            <div className="absolute top-3 right-3">
                              <span className="inline-flex items-center rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white">
                                from {formatCurrency(minPrice)}/night
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-5">
                          <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1.5">{place.name}</h3>
                          <p className="text-sm text-stone-500 line-clamp-2 mb-3">{place.shortDesc}</p>
                          <div className="flex items-center justify-between text-sm text-stone-500">
                            <div className="flex items-center gap-1.5">
                              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                              <span className="font-semibold text-stone-700">{place.rating.toFixed(1)}</span>
                              <span>({place.reviewCount})</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate ml-2">
                              <MapPin className="h-4 w-4 shrink-0" />
                              <span className="truncate">{place.barangay ?? place.address}</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            )}

            {results.activities.length > 0 && (
              <section>
                <h2 className="flex items-center gap-2 text-xl sm:text-2xl font-bold text-stone-900 mb-5">
                  <Sparkles className="h-5 w-5 text-violet-600" />
                  Activities
                  <span className="text-base font-normal text-stone-400">({results.activities.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {results.activities.map((activity: SearchActivity) => (
                    <Link
                      key={activity.id}
                      href={`/activities/${activity.slug}`}
                      className="bg-white rounded-2xl border border-stone-200 overflow-hidden hover:shadow-md transition-all"
                    >
                      <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                        {activity.coverImage ? (
                          <Image
                            src={activity.coverImage}
                            alt={activity.name}
                            fill
                            className="object-cover"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-violet-50">
                            <Sparkles className="h-10 w-10 text-violet-200" />
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1.5">{activity.name}</h3>
                        {activity.description && (
                          <p className="text-sm text-stone-500 line-clamp-2 mb-3">{activity.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                          {activity.price != null && (
                            <span className="flex items-center gap-1">
                              <Banknote className="h-3.5 w-3.5" />
                              {formatCurrency(activity.price)}
                            </span>
                          )}
                          {activity.scheduleInfo && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {activity.scheduleInfo}
                            </span>
                          )}
                          {activity.associatedSpot && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {activity.associatedSpot.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
