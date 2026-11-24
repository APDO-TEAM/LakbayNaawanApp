import { prisma } from "@/lib/db/prisma"
import { removeManagerIfOrphaned } from "@/lib/services/manager-accounts.service"
import type { AccommodationStatus } from "@prisma/client"

const ACCOMMODATION_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  address: true,
  barangay: true,
  status: true,
  featured: true,
  rating: true,
  reviewCount: true,
  contactPhone: true,
  facebookUrl: true,
  googleMapsUrl: true,
  accommodationType: true,
  lat: true,
  lng: true,
  amenities: { select: { id: true, name: true, icon: true } },
  roomTypes: { select: { id: true, name: true, pricePerNight: true, capacity: true, isAvailable: true, imageUrls: true } },
} as const

const ACCOMMODATION_DETAIL_SELECT = {
  ...ACCOMMODATION_CARD_SELECT,
  description: true,
  lat: true,
  lng: true,
  contactEmail: true,
  website: true,
  spotId: true,
  checkInTime: true,
  checkOutTime: true,
  managerId: true,
  images: { orderBy: { order: "asc" as const } },
  roomTypes: {
    select: {
      id: true, name: true, category: true, description: true, pricePerNight: true, capacity: true, isAvailable: true,
      bedCount: true, bedType: true, amenities: true, imageUrls: true,
    },
  },
  createdAt: true,
  updatedAt: true,
} as const

export interface GetAccommodationsParams {
  search?: string
  /** Stay page filters (Revision Report §18.3) */
  accommodationType?: string
  amenityId?: string
  maxPrice?: number
  status?: AccommodationStatus | "ALL"
  featuredOnly?: boolean
  page?: number
  pageSize?: number
}

export async function getAccommodations({
  search,
  accommodationType,
  amenityId,
  maxPrice,
  status,
  featuredOnly,
  page = 1,
  pageSize = 20,
}: GetAccommodationsParams = {}) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { address: { contains: search, mode: "insensitive" as const } },
              { shortDesc: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      status && status !== "ALL" ? { status } : {},
      featuredOnly ? { featured: true } : {},
      accommodationType ? { accommodationType } : {},
      amenityId ? { amenities: { some: { id: amenityId } } } : {},
      maxPrice != null ? { roomTypes: { some: { isAvailable: true, pricePerNight: { lte: maxPrice } } } } : {},
    ],
  }

  const [accommodations, total] = await Promise.all([
    prisma.accommodation.findMany({
      where,
      select: ACCOMMODATION_CARD_SELECT,
      orderBy: [{ featured: "desc" }, { rating: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.accommodation.count({ where }),
  ])

  return { accommodations, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getPublishedAccommodations(params: Omit<GetAccommodationsParams, "status"> = {}) {
  return getAccommodations({ ...params, status: "PUBLISHED" })
}

/** Accommodation types that at least one published listing uses — the Stay page's filter chips. */
export async function getPublishedAccommodationTypes() {
  const rows = await prisma.accommodation.groupBy({
    by: ["accommodationType"],
    where: { status: "PUBLISHED", accommodationType: { not: null } },
    _count: { _all: true },
  })
  return rows.map((r) => r.accommodationType!).sort()
}

export async function getAccommodationOptions() {
  return prisma.accommodation.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })
}

export async function getAccommodationBySlug(slug: string) {
  return prisma.accommodation.findUnique({
    where: { slug },
    select: ACCOMMODATION_DETAIL_SELECT,
  })
}

export async function getAccommodationById(id: string) {
  return prisma.accommodation.findUnique({
    where: { id },
    select: ACCOMMODATION_DETAIL_SELECT,
  })
}

// Optional select/time inputs arrive as "" when cleared — store null.
const blankToNull = <T extends Record<string, unknown>>(d: T) => {
  const out: Record<string, unknown> = { ...d }
  for (const k of ["accommodationType", "checkInTime", "checkOutTime"]) if (out[k] === "") out[k] = null
  return out as T
}

async function uniqueAccommodationSlug(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "accommodation"
  let slug = base
  for (let n = 2; await prisma.accommodation.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`
  return slug
}

export async function createAccommodation(data: {
  name: string
  slug?: string
  description: string
  shortDesc: string
  address: string
  barangay?: string | null
  lat?: number | null
  lng?: number | null
  contactPhone?: string | null
  contactEmail?: string | null
  website?: string | null
  facebookUrl?: string | null
  googleMapsUrl?: string | null
  status?: AccommodationStatus
  featured?: boolean
  managerId?: string | null
  amenityIds?: string[]
  spotId?: string | null
  accommodationType?: string | null
  checkInTime?: string | null
  checkOutTime?: string | null
}) {
  const { amenityIds = [], managerId, slug, ...rest } = blankToNull(data)
  return prisma.accommodation.create({
    data: {
      ...rest,
      slug: slug || (await uniqueAccommodationSlug(rest.name)),
      managerId: managerId ?? undefined,
      amenities: { connect: amenityIds.map((id) => ({ id })) },
    },
    select: ACCOMMODATION_DETAIL_SELECT,
  })
}

export async function updateAccommodation(
  id: string,
  data: Partial<Parameters<typeof createAccommodation>[0]> & { coverImage?: string | null }
) {
  const { amenityIds, ...rest } = blankToNull(data)
  return prisma.accommodation.update({
    where: { id },
    data: {
      ...rest,
      ...(amenityIds !== undefined && {
        amenities: { set: amenityIds.map((aid) => ({ id: aid })) },
      }),
    },
    select: ACCOMMODATION_DETAIL_SELECT,
  })
}

/** Permanent delete; the manager account goes too when it manages nothing else (#285). */
export async function deleteAccommodation(id: string) {
  const deleted = await prisma.accommodation.delete({ where: { id } })
  const managerCleanup = await removeManagerIfOrphaned(deleted.managerId)
  return { ...deleted, managerCleanup }
}

export async function assignAccommodationManager(accommodationId: string, managerId: string | null) {
  return prisma.accommodation.update({
    where: { id: accommodationId },
    data: { managerId },
    select: { id: true, name: true, managerId: true },
  })
}

// Images
export async function addAccommodationImage(data: {
  accommodationId: string
  url: string
  alt?: string
  isCover?: boolean
}) {
  return prisma.accommodationImage.create({ data })
}

export async function deleteAccommodationImage(imageId: string) {
  return prisma.accommodationImage.delete({ where: { id: imageId } })
}

export async function setAccommodationCoverImage(accommodationId: string, imageId: string) {
  await prisma.accommodationImage.updateMany({
    where: { accommodationId },
    data: { isCover: false },
  })
  const image = await prisma.accommodationImage.update({
    where: { id: imageId },
    data: { isCover: true },
  })
  await prisma.accommodation.update({
    where: { id: accommodationId },
    data: { coverImage: image.url },
  })
}

// Room types
export async function getRoomTypes(accommodationId: string) {
  return prisma.roomType.findMany({
    where: { accommodationId },
    orderBy: { pricePerNight: "asc" },
  })
}

export async function createRoomType(data: {
  accommodationId: string
  name: string
  category?: string | null
  description?: string | null
  capacity?: number
  pricePerNight: number
  isAvailable?: boolean
  bedCount?: number | null
  bedType?: string | null
  amenities?: string[]
  imageUrls?: string[]
}) {
  return prisma.roomType.create({ data: { ...data, bedType: data.bedType || null } })
}

export async function updateRoomType(
  id: string,
  data: {
    name?: string
    category?: string | null
    description?: string | null
    capacity?: number
    pricePerNight?: number
    isAvailable?: boolean
    bedCount?: number | null
    bedType?: string | null
    amenities?: string[]
    imageUrls?: string[]
  }
) {
  return prisma.roomType.update({ where: { id }, data: { ...data, ...(data.bedType !== undefined && { bedType: data.bedType || null }) } })
}

export async function deleteRoomType(id: string) {
  return prisma.roomType.delete({ where: { id } })
}

/** Review-QR secret — fetched separately (admin/manager only), never in public selects. */
export async function getAccommodationReviewToken(id: string) {
  const a = await prisma.accommodation.findUnique({ where: { id }, select: { reviewToken: true } })
  return a?.reviewToken ?? null
}

/** Published accommodation(s) at a tourist spot with their active rooms, for the destination page. */
export async function getAccommodationsForSpot(spotId: string) {
  return prisma.accommodation.findMany({
    where: { spotId, status: "PUBLISHED" },
    select: {
      id: true, name: true, slug: true,
      roomTypes: {
        where: { isAvailable: true },
        select: { id: true, name: true, capacity: true, pricePerNight: true, bedCount: true, bedType: true, imageUrls: true },
        orderBy: { pricePerNight: "asc" },
      },
    },
  })
}

/** Recorded visitors (headcount of accommodation check-ins) per accommodation, for Most Visited (#247). */
export async function getAccommodationVisitCounts(): Promise<Map<string, number>> {
  const rows = await prisma.visitorLog.groupBy({
    by: ["accommodationId"],
    where: { accommodationId: { not: null } },
    _sum: { groupSize: true },
  })
  return new Map(rows.map((r) => [r.accommodationId as string, r._sum.groupSize ?? 0]))
}
