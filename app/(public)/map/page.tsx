import type { Metadata } from "next"
import { MapPin } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { PublicMap } from "@/components/features/map/public-map"
import type { MapSpot, MapCategory } from "@/components/features/map/public-map"
import type { Prisma } from "@prisma/client"

type RawSpot = Prisma.TouristSpotGetPayload<{
  select: {
    id: true; name: true; slug: true; shortDesc: true; coverImage: true
    lat: true; lng: true; rating: true; reviewCount: true; address: true
    barangay: true; googleMapsUrl: true
    category: { select: { id: true; name: true; color: true } }
  }
}>

export const metadata: Metadata = {
  title: "Interactive Map",
  description: "Explore all Naawan tourist destinations on an interactive map.",
}

export const revalidate = 300

export default async function MapPage() {
  const [rawSpots, rawCategories] = await Promise.all([
    prisma.touristSpot.findMany({
      where: { status: "PUBLISHED", lat: { not: 0 }, lng: { not: 0 } },
      select: {
        id: true,
        name: true,
        slug: true,
        shortDesc: true,
        coverImage: true,
        lat: true,
        lng: true,
        rating: true,
        reviewCount: true,
        address: true,
        barangay: true,
        googleMapsUrl: true,
        category: { select: { id: true, name: true, color: true } },
      },
      orderBy: { visitCount: "desc" },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, name: true, color: true },
      orderBy: { name: "asc" },
    }),
  ])

  const spots: MapSpot[] = rawSpots.map((s: RawSpot) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    shortDesc: s.shortDesc,
    coverImage: s.coverImage,
    lat: s.lat,
    lng: s.lng,
    rating: s.rating,
    reviewCount: s.reviewCount,
    address: s.address,
    barangay: s.barangay,
    googleMapsUrl: s.googleMapsUrl,
    category: s.category,
  }))

  const categories: MapCategory[] = rawCategories

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* Page header */}
      <div className="bg-white border-b border-stone-100 shrink-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
                Interactive Map
              </h1>
              <p className="mt-1 text-base text-stone-600">
                {spots.length} destination{spots.length !== 1 ? "s" : ""} mapped across Naawan
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 mt-1">
              <span className="flex items-center gap-1.5 text-sm text-stone-500">
                <MapPin className="h-4 w-4 text-emerald-600" />
                Naawan, Misamis Oriental
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Map container — fills remaining height */}
      <div className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <div className="rounded-3xl border border-stone-200 bg-white shadow-sm overflow-hidden"
          style={{ height: "calc(100vh - 220px)", minHeight: "560px" }}>
          {spots.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-stone-400 p-8">
              <MapPin className="h-16 w-16 mb-4 opacity-20" />
              <p className="text-lg font-semibold">No mapped destinations yet</p>
              <p className="text-sm mt-1">Destinations will appear here once coordinates are added.</p>
            </div>
          ) : (
            <PublicMap spots={spots} categories={categories} />
          )}
        </div>
      </div>
    </div>
  )
}
