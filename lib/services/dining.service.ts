import { prisma } from "@/lib/db/prisma"
import type { DiningStatus, MealType } from "@prisma/client"

const DINING_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  address: true,
  barangay: true,
  cuisineType: true,
  mealTypes: true,
  priceRangeMin: true,
  priceRangeMax: true,
  status: true,
  featured: true,
  rating: true,
  reviewCount: true,
  openingTime: true,
  closingTime: true,
} as const

const DINING_DETAIL_SELECT = {
  ...DINING_CARD_SELECT,
  description: true,
  lat: true,
  lng: true,
  contactPhone: true,
  contactEmail: true,
  website: true,
  facebookUrl: true,
  googleMapsUrl: true,
  specialties: true,
  notes: true,
  images: { orderBy: { order: "asc" as const } },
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
  cuisineType: string | null
  mealTypes: MealType[]
  priceRangeMin: number | null
  priceRangeMax: number | null
  status: DiningStatus
  featured: boolean
  rating: number
  reviewCount: number
  openingTime: string | null
  closingTime: string | null
}

export interface GetDiningParams {
  search?: string
  status?: DiningStatus | "ALL"
  mealType?: MealType
  featuredOnly?: boolean
  page?: number
  pageSize?: number
}

export async function getDiningEstablishments({
  search,
  status,
  mealType,
  featuredOnly,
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
              { cuisineType: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      status && status !== "ALL" ? { status } : {},
      mealType ? { mealTypes: { has: mealType } } : {},
      featuredOnly ? { featured: true } : {},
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

export async function getActiveDiningEstablishments(params: Omit<GetDiningParams, "status"> = {}) {
  return getDiningEstablishments({ ...params, status: "ACTIVE" })
}

export async function getDiningBySlug(slug: string) {
  return prisma.diningEstablishment.findUnique({
    where: { slug },
    select: DINING_DETAIL_SELECT,
  })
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
  cuisineType?: string | null
  mealTypes?: MealType[]
  priceRangeMin?: number | null
  priceRangeMax?: number | null
  openingTime?: string | null
  closingTime?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  website?: string | null
  facebookUrl?: string | null
  googleMapsUrl?: string | null
  specialties?: string | null
  notes?: string | null
  status?: DiningStatus
  featured?: boolean
}) {
  return prisma.diningEstablishment.create({ data, select: DINING_DETAIL_SELECT })
}

export async function updateDining(
  id: string,
  data: Partial<Parameters<typeof createDining>[0]>
) {
  return prisma.diningEstablishment.update({
    where: { id },
    data,
    select: DINING_DETAIL_SELECT,
  })
}

export async function archiveDining(id: string) {
  return prisma.diningEstablishment.update({
    where: { id },
    data: { status: "INACTIVE" },
    select: { id: true, name: true },
  })
}

export async function deleteDining(id: string) {
  return prisma.diningEstablishment.delete({ where: { id } })
}

export async function addDiningImage(data: {
  diningId: string
  url: string
  alt?: string
  isCover?: boolean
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
