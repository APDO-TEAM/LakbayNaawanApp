import { prisma } from "@/lib/db/prisma"
import { removeManagerIfOrphaned } from "@/lib/services/manager-accounts.service"
import type { DiningCategory, DiningAvailability } from "@prisma/client"

const DINING_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  address: true,
  barangay: true,
  recommendedMeals: true,
  priceMin: true,
  priceMax: true,
  availability: true,
  featured: true,
  rating: true,
  reviewCount: true,
  contactPhone: true,
  facebookUrl: true,
  googleMapsUrl: true,
  openingTime: true,
  closingTime: true,
  avgWaitMinutes: true,
  tags: { select: { id: true, name: true, slug: true, icon: true } },
} as const

const DINING_DETAIL_SELECT = {
  ...DINING_CARD_SELECT,
  description: true,
  placeSpotId: true,
  placeAccommodationId: true,
  lat: true,
  lng: true,
  contactPhone: true,
  website: true,
  facebookUrl: true,
  googleMapsUrl: true,
  specialties: true,
  notes: true,
  images: { orderBy: { order: "asc" as const } },
  spots: { select: { id: true, name: true, slug: true } },
  managerId: true,
  createdAt: true,
  updatedAt: true,
} as const

export type DiningCardItem = {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  address: string
  barangay: string | null
  recommendedMeals: DiningCategory[]
  priceMin: number | null
  priceMax: number | null
  availability: DiningAvailability
  featured: boolean
  rating: number
  reviewCount: number
}

export interface GetDiningParams {
  search?: string
  availability?: DiningAvailability | "ALL"
  meal?: DiningCategory
  tagId?: string
  featuredOnly?: boolean
  /** Places whose cheapest dish is within this per-person budget. */
  maxPrice?: number
  barangay?: string
  page?: number
  pageSize?: number
}

export async function getDiningEstablishments({
  search,
  availability,
  meal,
  tagId,
  featuredOnly,
  maxPrice,
  barangay,
  page = 1,
  pageSize = 20,
}: GetDiningParams = {}) {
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
      availability && availability !== "ALL" ? { availability } : {},
      meal ? { recommendedMeals: { has: meal } } : {},
      tagId ? { tags: { some: { id: tagId } } } : {},
      featuredOnly ? { featured: true } : {},
      maxPrice != null ? { priceMin: { lte: maxPrice } } : {},
      barangay ? { barangay: { startsWith: barangay.trim(), mode: "insensitive" as const } } : {},
    ],
  }

  const [establishments, total] = await Promise.all([
    prisma.diningEstablishment.findMany({
      where,
      select: DINING_CARD_SELECT,
      orderBy: [{ featured: "desc" }, { rating: "desc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.diningEstablishment.count({ where }),
  ])

  return { establishments, total, totalPages: Math.ceil(total / pageSize) }
}

/** Barangays that have an available dining place — the Dining page's Barangay filter. */
export async function getDiningBarangays() {
  const rows = await prisma.diningEstablishment.findMany({
    where: { availability: "AVAILABLE", barangay: { not: null } },
    select: { barangay: true },
    distinct: ["barangay"],
    orderBy: { barangay: "asc" },
  })
  return [...new Set(rows.map((r) => r.barangay!.trim()).filter(Boolean))]
}

export async function getAvailableDiningEstablishments(params: Omit<GetDiningParams, "availability"> = {}) {
  return getDiningEstablishments({ ...params, availability: "AVAILABLE" })
}

export async function getDiningOptions() {
  return prisma.diningEstablishment.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })
}

export async function getDiningBySlug(slug: string) {
  return prisma.diningEstablishment.findUnique({
    where: { slug },
    select: DINING_DETAIL_SELECT,
  })
}

/**
 * The review-QR secret — fetched separately (admin/manager pages only) so it
 * never rides along in the public detail select.
 */
export async function getDiningReviewToken(id: string) {
  const d = await prisma.diningEstablishment.findUnique({ where: { id }, select: { reviewToken: true } })
  return d?.reviewToken ?? null
}

export async function getDiningById(id: string) {
  return prisma.diningEstablishment.findUnique({
    where: { id },
    select: DINING_DETAIL_SELECT,
  })
}

export async function createDining(data: {
  name: string
  slug: string
  description: string
  shortDesc: string
  address: string
  barangay?: string | null
  lat?: number | null
  lng?: number | null
  recommendedMeals?: DiningCategory[]
  priceMin?: number | null
  priceMax?: number | null
  availability?: DiningAvailability
  featured?: boolean
  contactPhone?: string | null
  website?: string | null
  facebookUrl?: string | null
  googleMapsUrl?: string | null
  specialties?: string | null
  notes?: string | null
  openingTime?: string | null
  closingTime?: string | null
  avgWaitMinutes?: number | null
  tagIds?: string[]
  managerId?: string | null
  placeSpotId?: string | null
  placeAccommodationId?: string | null
}) {
  const { tagIds, managerId, ...rest } = data
  return prisma.diningEstablishment.create({
    data: {
      ...rest,
      managerId: managerId ?? undefined,
      ...(tagIds !== undefined && { tags: { connect: tagIds.map((id) => ({ id })) } }),
    },
    select: DINING_DETAIL_SELECT,
  })
}

export async function updateDining(
  id: string,
  data: Partial<Parameters<typeof createDining>[0]>
) {
  const { tagIds, ...rest } = data
  return prisma.diningEstablishment.update({
    where: { id },
    data: {
      ...rest,
      ...(tagIds !== undefined && { tags: { set: tagIds.map((tid) => ({ id: tid })) } }),
    },
    select: DINING_DETAIL_SELECT,
  })
}

export async function toggleDiningAvailability(id: string, availability: DiningAvailability) {
  return prisma.diningEstablishment.update({
    where: { id },
    data: { availability },
    select: { id: true, name: true, availability: true },
  })
}

/** Permanent delete; the manager account goes too when it manages nothing else (#285). */
export async function deleteDining(id: string) {
  const deleted = await prisma.diningEstablishment.delete({ where: { id } })
  const managerCleanup = await removeManagerIfOrphaned(deleted.managerId)
  return { ...deleted, managerCleanup }
}

export async function addDiningImage(data: {
  diningId: string
  url: string
  alt?: string
  isCover?: boolean
  imageType?: "GENERAL" | "MENU"
}) {
  return prisma.diningImage.create({ data })
}

export async function deleteDiningImage(imageId: string) {
  return prisma.diningImage.delete({ where: { id: imageId } })
}

export async function setDiningCoverImage(diningId: string, imageId: string) {
  await prisma.diningImage.updateMany({
    where: { diningId },
    data: { isCover: false },
  })
  const image = await prisma.diningImage.update({
    where: { id: imageId },
    data: { isCover: true },
  })
  await prisma.diningEstablishment.update({
    where: { id: diningId },
    data: { coverImage: image.url },
  })
}
