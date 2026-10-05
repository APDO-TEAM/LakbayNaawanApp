import { prisma } from "@/lib/db/prisma"
import type { SpotStatus, ItineraryTheme } from "@prisma/client"
import { NAAWAN_BUS_TERMINAL_SLUG } from "@/lib/services/itinerary.service"

const SPOT_CARD_SELECT = {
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
  featured: true,
  isCertified: true,
  openingTime: true,
  closingTime: true,
  category: { select: { id: true, name: true, icon: true, color: true } },
  manager: { select: { id: true, name: true, email: true } },
} as const

const SPOT_DETAIL_SELECT = {
  ...SPOT_CARD_SELECT,
  categoryId: true,
  description: true,
  lat: true,
  lng: true,
  childFee: true,
  seniorFee: true,
  themes: true,
  contactPhone: true,
  contactEmail: true,
  website: true,
  facebookUrl: true,
  googleMapsUrl: true,
  safetyNotes: true,
  travelTips: true,
  rulesAndRegulations: true,
  managerId: true,
  images: { orderBy: { order: "asc" as const } },
  amenities: { select: { id: true, name: true, icon: true } },
  activities: { select: { id: true, name: true, icon: true } },
  diningOptions: {
    select: {
      id: true, name: true, slug: true, shortDesc: true, coverImage: true,
      priceMin: true, priceMax: true, recommendedMeals: true, rating: true, reviewCount: true,
      availability: true,
    },
  },
  fareRates: { where: { isActive: true }, orderBy: { createdAt: "asc" as const } },
  createdAt: true,
  updatedAt: true,
} as const

export type SortOption = "featured" | "rating" | "visits" | "newest" | "budget"

export interface GetSpotsParams {
  search?: string
  status?: SpotStatus | "ALL"
  categoryId?: string
  activityId?: string
  featuredOnly?: boolean
  minRating?: number
  maxFee?: number
  freeOnly?: boolean
  sort?: SortOption
  page?: number
  pageSize?: number
}

function buildOrderBy(sort?: SortOption) {
  switch (sort) {
    case "rating":  return [{ rating: "desc" as const }]
    case "visits":  return [{ visitCount: "desc" as const }]
    case "newest":  return [{ createdAt: "desc" as const }]
    case "budget":  return [{ adultFee: "asc" as const }, { entryFee: "asc" as const }]
    default:        return [{ featured: "desc" as const }, { visitCount: "desc" as const }]
  }
}

export async function getSpots({
  search,
  status,
  categoryId,
  activityId,
  featuredOnly,
  minRating,
  maxFee,
  freeOnly,
  sort,
  page = 1,
  pageSize = 20,
}: GetSpotsParams = {}) {
  const where = {
    AND: [
      // Excludes the seeded Naawan Bus Terminal reference location — it's a
      // real TouristSpot row (so it can be a Transport Route endpoint), not
      // an actual destination, so it shouldn't clutter this list.
      { slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { address: { contains: search, mode: "insensitive" as const } },
              { barangay: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      status && status !== "ALL" ? { status } : {},
      categoryId ? { categoryId } : {},
      activityId ? { activities: { some: { id: activityId } } } : {},
      featuredOnly ? { featured: true } : {},
      minRating ? { rating: { gte: minRating } } : {},
      freeOnly ? { OR: [{ adultFee: 0 }, { adultFee: null }, { entryFee: 0 }, { entryFee: null }] } : {},
      maxFee != null && !freeOnly
        ? { OR: [{ adultFee: { lte: maxFee } }, { adultFee: null }] }
        : {},
    ],
  }

  const [spots, total] = await Promise.all([
    prisma.touristSpot.findMany({
      where,
      select: SPOT_CARD_SELECT,
      orderBy: buildOrderBy(sort),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.touristSpot.count({ where }),
  ])

  return { spots, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getPublishedSpots(params: Omit<GetSpotsParams, "status"> = {}) {
  return getSpots({ ...params, status: "PUBLISHED" })
}

export async function getSpotOptions() {
  return prisma.touristSpot.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })
}

export async function getSpotBySlug(slug: string) {
  return prisma.touristSpot.findUnique({
    where: { slug },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function getSpotById(id: string) {
  return prisma.touristSpot.findUnique({
    where: { id },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function createSpot(data: {
  name: string
  slug: string
  description: string
  shortDesc: string
  address: string
  barangay?: string
  lat: number
  lng: number
  categoryId?: string
  adultFee?: number
  childFee?: number
  seniorFee?: number
  entryFee?: number
  openingTime?: string
  closingTime?: string
  contactPhone?: string
  contactEmail?: string
  website?: string
  facebookUrl?: string
  googleMapsUrl?: string
  safetyNotes?: string
  travelTips?: string
  amenityIds?: string[]
  activityIds?: string[]
  diningIds?: string[]
  themes?: ItineraryTheme[]
  status?: SpotStatus
  featured?: boolean
  managerId?: string | null
}) {
  const { amenityIds = [], activityIds = [], diningIds = [], managerId, ...rest } = data
  return prisma.touristSpot.create({
    data: {
      ...rest,
      managerId: managerId ?? undefined,
      amenities: { connect: amenityIds.map((id) => ({ id })) },
      activities: { connect: activityIds.map((id) => ({ id })) },
      diningOptions: { connect: diningIds.map((id) => ({ id })) },
    },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function updateSpot(
  id: string,
  data: {
    name?: string
    slug?: string
    description?: string
    shortDesc?: string
    address?: string
    barangay?: string
    lat?: number
    lng?: number
    categoryId?: string | null
    adultFee?: number | null
    childFee?: number | null
    seniorFee?: number | null
    entryFee?: number | null
    openingTime?: string | null
    closingTime?: string | null
    contactPhone?: string | null
    contactEmail?: string | null
    website?: string | null
    facebookUrl?: string | null
    googleMapsUrl?: string | null
    safetyNotes?: string | null
    travelTips?: string | null
    rulesAndRegulations?: string | null
    amenityIds?: string[]
    activityIds?: string[]
    diningIds?: string[]
    themes?: ItineraryTheme[]
    status?: SpotStatus
    featured?: boolean
    managerId?: string | null
    coverImage?: string | null
  }
) {
  const { amenityIds, activityIds, diningIds, ...rest } = data
  return prisma.touristSpot.update({
    where: { id },
    data: {
      ...rest,
      ...(amenityIds !== undefined && {
        amenities: { set: amenityIds.map((aid) => ({ id: aid })) },
      }),
      ...(activityIds !== undefined && {
        activities: { set: activityIds.map((aid) => ({ id: aid })) },
      }),
      ...(diningIds !== undefined && {
        diningOptions: { set: diningIds.map((did) => ({ id: did })) },
      }),
    },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function archiveSpot(id: string) {
  return prisma.touristSpot.update({
    where: { id },
    data: { status: "ARCHIVED" },
    select: { id: true, name: true, status: true },
  })
}

export async function restoreSpot(id: string) {
  return prisma.touristSpot.update({
    where: { id },
    data: { status: "DRAFT" },
    select: { id: true, name: true, status: true },
  })
}

// Records referencing a spot with an onDelete: RESTRICT relation — a hard
// delete must be blocked (not cascaded) while any of these exist, so visitor
// and feedback history is never silently destroyed. circuitStops is reported
// for visibility but deliberately excluded from the "total" gate below: a
// circuit stop is just an admin-curated route membership, not user-generated
// history, so deleteSpot() prunes it automatically instead of blocking on it.
export async function getSpotDeletionBlockers(id: string) {
  const [visitorLogs, feedbacks, itineraryStops, circuitStops] = await Promise.all([
    prisma.visitorLog.count({ where: { spotId: id } }),
    prisma.feedback.count({ where: { spotId: id } }),
    prisma.itineraryStop.count({ where: { spotId: id } }),
    prisma.tourismCircuitStop.count({ where: { spotId: id } }),
  ])
  return {
    visitorLogs, feedbacks, itineraryStops, circuitStops,
    total: visitorLogs + feedbacks + itineraryStops,
  }
}

export async function deleteSpot(id: string) {
  const blockers = await getSpotDeletionBlockers(id)
  if (blockers.total > 0) {
    throw new Error(
      `Cannot permanently delete — this spot has ${blockers.visitorLogs} visitor log(s), ${blockers.feedbacks} feedback entr(y/ies), and ${blockers.itineraryStops} saved itinerary stop(s) referencing it. Archive it instead, or remove those records first.`
    )
  }

  const spot = await prisma.touristSpot.findUnique({ where: { id }, select: { managerId: true } })

  const [, deleted] = await prisma.$transaction([
    prisma.tourismCircuitStop.deleteMany({ where: { spotId: id } }),
    prisma.touristSpot.delete({ where: { id } }),
  ])

  // A manager account with no other establishment left to manage is
  // orphaned — clean it up too so it doesn't linger on the Users page. A
  // manager can now be linked to spots, dining establishments, and
  // accommodations at once, so this must check all three before deleting
  // the account, not just remaining TouristSpots.
  if (spot?.managerId) {
    const [remainingSpots, remainingDining, remainingAccommodations] = await Promise.all([
      prisma.touristSpot.count({ where: { managerId: spot.managerId } }),
      prisma.diningEstablishment.count({ where: { managerId: spot.managerId } }),
      prisma.accommodation.count({ where: { managerId: spot.managerId } }),
    ])
    if (remainingSpots === 0 && remainingDining === 0 && remainingAccommodations === 0) {
      await prisma.user.delete({ where: { id: spot.managerId } }).catch(() => {
        // Best-effort — if this somehow fails, the spot deletion above still succeeded.
      })
    }
  }

  return deleted
}

// A deliberately separate action from the general spot edit form — the
// "Certified Tourism of Naawan" badge is only ever set by authorized
// tourism personnel via this dedicated toggle, never bundled into a normal
// edit and never defaulted on for new spots.
export async function setSpotCertified(id: string, isCertified: boolean) {
  return prisma.touristSpot.update({
    where: { id },
    data: { isCertified },
    select: { id: true, name: true, isCertified: true },
  })
}

export async function assignManager(spotId: string, managerId: string | null) {
  return prisma.touristSpot.update({
    where: { id: spotId },
    data: { managerId },
    select: { id: true, name: true, managerId: true },
  })
}

// Images
export async function addSpotImage(data: {
  spotId: string
  url: string
  alt?: string
  order?: number
  isCover?: boolean
}) {
  return prisma.touristSpotImage.create({ data })
}

export async function deleteSpotImage(spotId: string, imageId: string) {
  const result = await prisma.touristSpotImage.deleteMany({
    where: { id: imageId, spotId },
  })
  if (result.count === 0) {
    throw new Error("Image not found for this spot.")
  }
}

export async function setCoverImage(spotId: string, imageId: string) {
  const image = await prisma.touristSpotImage.findFirst({
    where: { id: imageId, spotId },
  })
  if (!image) {
    throw new Error("Image not found for this spot.")
  }
  await prisma.touristSpotImage.updateMany({
    where: { spotId },
    data: { isCover: false },
  })
  await prisma.touristSpotImage.update({
    where: { id: imageId },
    data: { isCover: true },
  })
  await prisma.touristSpot.update({
    where: { id: spotId },
    data: { coverImage: image.url },
  })
}

export async function getSpotImages(spotId: string) {
  return prisma.touristSpotImage.findMany({
    where: { spotId },
    orderBy: { order: "asc" },
  })
}

// Managers
export async function getAvailableManagers() {
  return prisma.user.findMany({
    where: { role: "MANAGER", status: "ACTIVE" },
    select: { id: true, name: true, email: true, managedSpots: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  })
}
