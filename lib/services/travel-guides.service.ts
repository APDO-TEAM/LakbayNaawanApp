import { prisma } from "@/lib/db/prisma"

const TRAVEL_GUIDE_SELECT = {
  id: true,
  originCity: true,
  isActive: true,
  mapImageUrl: true,
  steps: { orderBy: { order: "asc" as const } },
  createdAt: true,
  updatedAt: true,
} as const

export async function getTravelGuides(includeInactive = false) {
  return prisma.travelGuide.findMany({
    where: includeInactive ? undefined : { isActive: true },
    select: TRAVEL_GUIDE_SELECT,
    orderBy: { originCity: "asc" },
  })
}

export async function getTravelGuideById(id: string) {
  return prisma.travelGuide.findUnique({ where: { id }, select: TRAVEL_GUIDE_SELECT })
}

export async function getTravelGuideByCity(originCity: string) {
  return prisma.travelGuide.findUnique({ where: { originCity }, select: TRAVEL_GUIDE_SELECT })
}

export async function createTravelGuide(data: {
  originCity: string
  isActive?: boolean
  mapImageUrl?: string | null
}) {
  return prisma.travelGuide.create({ data, select: TRAVEL_GUIDE_SELECT })
}

export async function updateTravelGuide(
  id: string,
  data: { originCity?: string; isActive?: boolean; mapImageUrl?: string | null }
) {
  return prisma.travelGuide.update({ where: { id }, data, select: TRAVEL_GUIDE_SELECT })
}

export async function deleteTravelGuide(id: string) {
  return prisma.travelGuide.delete({ where: { id } })
}

export async function createTravelGuideStep(data: {
  travelGuideId: string
  order: number
  title: string
  description: string
  transportType?: string | null
  estimatedDuration?: string | null
  estimatedFare?: string | null
}) {
  return prisma.travelGuideStep.create({ data })
}

export async function updateTravelGuideStep(
  id: string,
  data: {
    order?: number
    title?: string
    description?: string
    transportType?: string | null
    estimatedDuration?: string | null
    estimatedFare?: string | null
  }
) {
  return prisma.travelGuideStep.update({ where: { id }, data })
}

export async function deleteTravelGuideStep(id: string) {
  return prisma.travelGuideStep.delete({ where: { id } })
}
