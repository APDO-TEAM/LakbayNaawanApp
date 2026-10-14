import { prisma } from "@/lib/db/prisma"

const TRAVEL_GUIDE_SELECT = {
  id: true,
  originCity: true,
  label: true,
  isActive: true,
  mapImageUrl: true,
  googleMapsUrl: true,
  notes: true,
  steps: { orderBy: { order: "asc" as const } },
  createdAt: true,
  updatedAt: true,
} as const

export async function getTravelGuides(includeInactive = false) {
  return prisma.travelGuide.findMany({
    where: includeInactive ? undefined : { isActive: true },
    select: TRAVEL_GUIDE_SELECT,
    orderBy: [{ originCity: "asc" }, { label: "asc" }],
  })
}

export async function getTravelGuideById(id: string) {
  return prisma.travelGuide.findUnique({ where: { id }, select: TRAVEL_GUIDE_SELECT })
}

/** All travel options (e.g. "By Air", "By Sea + Land") for a given city. */
export async function getTravelGuidesByCity(originCity: string, includeInactive = false) {
  return prisma.travelGuide.findMany({
    where: {
      originCity: { equals: originCity, mode: "insensitive" },
      ...(includeInactive ? {} : { isActive: true }),
    },
    select: TRAVEL_GUIDE_SELECT,
    orderBy: { label: "asc" },
  })
}

export async function createTravelGuide(data: {
  originCity: string
  label?: string
  isActive?: boolean
  mapImageUrl?: string | null
  googleMapsUrl?: string | null
  notes?: string | null
}) {
  return prisma.travelGuide.create({ data, select: TRAVEL_GUIDE_SELECT })
}

export async function updateTravelGuide(
  id: string,
  data: {
    originCity?: string
    label?: string
    isActive?: boolean
    mapImageUrl?: string | null
    googleMapsUrl?: string | null
    notes?: string | null
  }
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
  fromLocation?: string | null
  toLocation?: string | null
  transferPoint?: string | null
  estimatedDuration?: string | null
  estimatedFare?: string | null
  bookingUrl?: string | null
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
    fromLocation?: string | null
    toLocation?: string | null
    transferPoint?: string | null
    estimatedDuration?: string | null
    estimatedFare?: string | null
    bookingUrl?: string | null
  }
) {
  return prisma.travelGuideStep.update({ where: { id }, data })
}

export async function deleteTravelGuideStep(id: string) {
  return prisma.travelGuideStep.delete({ where: { id } })
}

/** Persists a new step order for a guide in one transaction (drag/reorder). */
export async function reorderTravelGuideSteps(travelGuideId: string, orderedStepIds: string[]) {
  await prisma.$transaction(
    orderedStepIds.map((id, index) =>
      prisma.travelGuideStep.update({
        where: { id, travelGuideId },
        data: { order: index },
      })
    )
  )
}
