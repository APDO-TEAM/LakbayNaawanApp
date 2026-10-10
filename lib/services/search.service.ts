import { prisma } from "@/lib/db/prisma"
import { NAAWAN_BUS_TERMINAL_SLUG } from "@/lib/services/itinerary.service"

// Caps the number of rows fetched per content type so a broad query (e.g. a
// single common letter) can't balloon the homepage search into a huge page.
const RESULTS_PER_TYPE = 12

function containsInsensitive(value: string) {
  return { contains: value, mode: "insensitive" as const }
}

async function searchDestinations(query: string) {
  return prisma.touristSpot.findMany({
    where: {
      status: "PUBLISHED",
      // Excludes the seeded Naawan Bus Terminal reference location — it's a
      // real TouristSpot row (used as a Transport Route endpoint), not an
      // actual destination, so it shouldn't surface in search results.
      slug: { not: NAAWAN_BUS_TERMINAL_SLUG },
      OR: [
        { name: containsInsensitive(query) },
        { shortDesc: containsInsensitive(query) },
        { description: containsInsensitive(query) },
        { address: containsInsensitive(query) },
        { barangay: containsInsensitive(query) },
        { category: { name: containsInsensitive(query) } },
      ],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      address: true,
      barangay: true,
      adultFee: true,
      entryFee: true,
      rating: true,
      reviewCount: true,
      visitCount: true,
      status: true,
      isCertified: true,
      category: { select: { id: true, name: true, icon: true, color: true } },
    },
    orderBy: [{ featured: "desc" }, { visitCount: "desc" }],
    take: RESULTS_PER_TYPE,
  })
}

async function searchDining(query: string) {
  return prisma.diningEstablishment.findMany({
    where: {
      availability: "AVAILABLE",
      OR: [
        { name: containsInsensitive(query) },
        { shortDesc: containsInsensitive(query) },
        { description: containsInsensitive(query) },
        { specialties: containsInsensitive(query) },
        { address: containsInsensitive(query) },
        { barangay: containsInsensitive(query) },
        { tags: { some: { name: containsInsensitive(query) } } },
      ],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      address: true,
      barangay: true,
      priceMin: true,
      priceMax: true,
      rating: true,
      reviewCount: true,
      tags: { select: { id: true, name: true } },
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
    take: RESULTS_PER_TYPE,
  })
}

async function searchAccommodations(query: string) {
  return prisma.accommodation.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { name: containsInsensitive(query) },
        { shortDesc: containsInsensitive(query) },
        { description: containsInsensitive(query) },
        { address: containsInsensitive(query) },
        { barangay: containsInsensitive(query) },
        { amenities: { some: { name: containsInsensitive(query) } } },
      ],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      address: true,
      barangay: true,
      rating: true,
      reviewCount: true,
      roomTypes: { select: { pricePerNight: true } },
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
    take: RESULTS_PER_TYPE,
  })
}

async function searchActivities(query: string) {
  return prisma.activity.findMany({
    where: {
      isActive: true,
      OR: [
        { name: containsInsensitive(query) },
        { description: containsInsensitive(query) },
      ],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      description: true,
      coverImage: true,
      price: true,
      scheduleInfo: true,
      associatedSpot: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { name: "asc" },
    take: RESULTS_PER_TYPE,
  })
}

export type SearchDestination = Awaited<ReturnType<typeof searchDestinations>>[number]
export type SearchDining = Awaited<ReturnType<typeof searchDining>>[number]
export type SearchAccommodation = Awaited<ReturnType<typeof searchAccommodations>>[number]
export type SearchActivity = Awaited<ReturnType<typeof searchActivities>>[number]

export interface SearchAllResults {
  destinations: SearchDestination[]
  dining: SearchDining[]
  accommodations: SearchAccommodation[]
  activities: SearchActivity[]
  total: number
}

// Runs a single case-insensitive keyword search across all four
// visitor-facing content types at once (Destinations, Dining,
// Accommodations, Activities), used by the homepage hero "Explore" search
// and the /search results page. Only published/available items are
// returned — the same status each type's own public listing page filters
// on — so search never surfaces drafts or archived content.
export async function searchAll(query: string): Promise<SearchAllResults> {
  const trimmed = query.trim()
  if (!trimmed) {
    return { destinations: [], dining: [], accommodations: [], activities: [], total: 0 }
  }

  const [destinations, dining, accommodations, activities] = await Promise.all([
    searchDestinations(trimmed),
    searchDining(trimmed),
    searchAccommodations(trimmed),
    searchActivities(trimmed),
  ])

  return {
    destinations,
    dining,
    accommodations,
    activities,
    total: destinations.length + dining.length + accommodations.length + activities.length,
  }
}
