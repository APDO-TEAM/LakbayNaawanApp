import type { Metadata } from "next"
import Link from "next/link"
import { MapPin, LayoutGrid, List } from "lucide-react"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
import { DestinationCard } from "@/components/shared/destination-card"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { DestinationsSearch, CategoryChips, SortSelect } from "./destinations-filter"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { BroadLeaf, PalmFrond, SoftWaves } from "@/components/features/home/decor"
import { cn } from "@/lib/utils"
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
    view?: string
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

  const view = params.view === "list" ? "list" : "grid"
  const [{ spots, total, totalPages }, categories, featured] = await Promise.all([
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
    // Banner photo: the top featured destination, whatever the filters are
    getPublishedSpots({ sort: "featured", page: 1, pageSize: 14 }),
  ])
  // A scenic nature photo for the banner, like the concept's landscape
  const heroImage =
    (featured.spots.find((s) => s.coverImage && /falls|spring/i.test(s.name)) ??
      featured.spots.find((s) => s.coverImage && /nature|beach/i.test(s.category?.name ?? "")) ??
      featured.spots.find((s) => s.coverImage))?.coverImage ?? null
  const viewHref = (v: "grid" | "list") => {
    const q = new URLSearchParams(Object.entries(params).filter(([k, val]) => k !== "view" && val) as [string, string][])
    if (v === "list") q.set("view", "list")
    return q.size ? `/destinations?${q}` : "/destinations"
  }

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
    <div className="relative min-h-screen bg-[#fbf7f0]">
      <PageHero
        image={heroImage}
        eyebrow="Discover · Explore · Experience"
        title="Explore Naawan's Destinations"
        subtitle="Beaches, mountains, waterfalls, and cultural gems waiting for you in Naawan, Misamis Oriental."
        tagline={["Naawan", "is Home"]}
      >
        <DestinationsSearch activeMinRating={minRating} activeSort={sort} />
      </PageHero>

      {/* Cream background with soft waves and leaves, like the concept */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[28rem] bottom-0 overflow-hidden">
        <SoftWaves className="absolute inset-x-0 top-[30rem] h-72 w-full opacity-60" />
        <BroadLeaf className="absolute -left-14 top-40 h-80 w-60 text-emerald-800/[0.07] rotate-[25deg]" />
        <PalmFrond flip className="absolute -right-12 top-16 h-96 w-96 text-emerald-800/[0.08]" />
        <BroadLeaf className="absolute -right-10 top-[40rem] h-72 w-56 text-emerald-800/[0.07] -rotate-[20deg]" />
        <PalmFrond className="absolute -left-16 top-[60rem] h-96 w-96 text-emerald-800/[0.07]" />
        <PalmFrond flip className="absolute -right-16 bottom-10 h-80 w-80 text-emerald-800/[0.08]" />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        <CategoryChips categories={categories} activeFreeOnly={freeOnly} />
        <ResultsBar count={`${total} destination${total !== 1 ? "s" : ""} across Naawan, Misamis Oriental`}>
          <SortSelect activeSort={sort} />
          <div className="flex gap-1" role="group" aria-label="View">
            {(["grid", "list"] as const).map((v) => (
              <Link key={v} href={viewHref(v)} aria-label={v === "grid" ? "Grid view" : "List view"} aria-current={view === v ? "true" : undefined}
                className={cn("flex h-10 w-10 items-center justify-center rounded-xl shadow-sm", view === v ? "bg-emerald-700 text-white" : "bg-white text-stone-600 hover:text-emerald-700")}>
                {v === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
              </Link>
            ))}
          </div>
        </ResultsBar>
      </div>

      {/* Grid */}
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-12">
        {cards.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No destinations found"
            description="Try adjusting your search or filters. More destinations are being added regularly."
          />
        ) : (
          <>
            <div className={view === "list" ? "space-y-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"}>
              {cards.map((spot: TouristSpotCard) => (
                <DestinationCard key={spot.id} spot={spot} layout={view} />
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
