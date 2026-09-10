import { prisma } from "@/lib/db/prisma"
import type { SpotStatus, ItineraryTheme } from "@prisma/client"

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
  themes?: ItineraryTheme[]
  status?: SpotStatus
  featured?: boolean
  managerId?: string | null
}) {
  const { amenityIds = [], activityIds = [], managerId, ...rest } = data
  return prisma.touristSpot.create({
    data: {
      ...rest,
      managerId: managerId ?? undefined,
      amenities: { connect: amenityIds.map((id) => ({ id })) },
      activities: { connect: activityIds.map((id) => ({ id })) },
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
    themes?: ItineraryTheme[]
    status?: SpotStatus
    featured?: boolean
    managerId?: string | null
    coverImage?: string | null
  }
) {
  const { amenityIds, activityIds, ...rest } = data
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
// and feedback history is never silently destroyed.
export async function getSpotDeletionBlockers(id: string) {
  const [visitorLogs, feedbacks, itineraryStops, circuitStops] = await Promise.all([
    prisma.visitorLog.count({ where: { spotId: id } }),
    prisma.feedback.count({ where: { spotId: id } }),
    prisma.itineraryStop.count({ where: { spotId: id } }),
    prisma.tourismCircuitStop.count({ where: { spotId: id } }),
  ])
  return {
    visitorLogs, feedbacks, itineraryStops, circuitStops,
    total: visitorLogs + feedbacks + itineraryStops + circuitStops,
  }
}

export async function deleteSpot(id: string) {
  const blockers = await getSpotDeletionBlockers(id)
  if (blockers.total > 0) {
    throw new Error(
      `Cannot permanently delete — this spot has ${blockers.visitorLogs} visitor log(s), ${blockers.feedbacks} feedback entr(y/ies), and ${blockers.itineraryStops} saved itinerary stop(s) referencing it. Archive it instead, or remove those records first.`
    )
  }
  return prisma.touristSpot.delete({ where: { id } })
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
