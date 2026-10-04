import type { Metadata } from "next"
import Link from "next/link"
import { MapPin } from "lucide-react"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
import { DestinationCard } from "@/components/shared/destination-card"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { PublicDestinationsFilter } from "./destinations-filter"
import type { TouristSpotCard } from "@/types"

type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]

export const metadata: Metadata = {
  title: "Destinations",
  description:
    "Browse all tourist destinations in Naawan, Misamis Oriental. Find beaches, mountains, heritage sites, and more.",
}

import type { SortOption } from "@/lib/services/tourist-spots.service"

interface DestinationsPageProps {
  searchParams: Promise<{
    search?: string
    categoryId?: string
    activityId?: string
    sort?: string
    minRating?: string
    freeOnly?: string
    page?: string
  }>
}

export default async function DestinationsPage({
  searchParams,
}: DestinationsPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const minRating = params.minRating ? Number(params.minRating) : undefined
  const freeOnly = params.freeOnly === "1"
  const sort = (params.sort ?? "featured") as SortOption

  const [{ spots, total, totalPages }, categories] = await Promise.all([
    getPublishedSpots({
      search: params.search,
      categoryId: params.categoryId,
      activityId: params.activityId,
      minRating,
      freeOnly,
      sort,
      page,
      pageSize: 12,
    }),
    getCategories(),
  ])

  const cards: TouristSpotCard[] = spots.map((s: SpotListItem) => ({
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
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">
                Explore Naawan&apos;s Destinations
              </h1>
              <p className="mt-2 text-base sm:text-lg text-stone-600">
                {total} destination{total !== 1 ? "s" : ""} across Naawan, Misamis Oriental
              </p>
            </div>
          </div>

          <PublicDestinationsFilter
            categories={categories}
            activeSort={sort}
            activeMinRating={minRating}
            activeFreeOnly={freeOnly}
          />
        </div>
      </div>

      {/* Grid */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {cards.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No destinations found"
            description="Try adjusting your search or filters. More destinations are being added regularly."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {cards.map((spot: TouristSpotCard) => (
                <DestinationCard key={spot.id} spot={spot} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-10">
                {page > 1 && (
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link
                      href={`?${new URLSearchParams({ ...params, page: String(page - 1) })}`}
                    >
                      Previous
                    </Link>
                  </Button>
                )}
                <span className="text-sm text-stone-500">
                  Page {page} of {totalPages}
                </span>
                {page < totalPages && (
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link
                      href={`?${new URLSearchParams({ ...params, page: String(page + 1) })}`}
                    >
                      Next
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
