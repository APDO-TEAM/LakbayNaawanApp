import { prisma } from "@/lib/db/prisma"
import type { SpotTravelGuideInput } from "@/lib/validations/spot-travel-guide.schema"
import { totalFare } from "@/lib/utils/travel-guide-fares"

// Travel Guide per tourist spot: ordered rides from Naawan Bus Terminal (#163/#164).

const STEP_SELECT = {
  id: true,
  order: true,
  transportType: true,
  instruction: true,
  boardingLocation: true,
  dropOffLocation: true,
  fare: true,
  fareRouteId: true,
  fareRoute: { select: { fare: true, isActive: true, fromSpot: { select: { name: true } }, toSpot: { select: { name: true } } } },
} as const

export async function getSpotTravelGuides({ search, spotId, page = 1, pageSize = 20 }: { search?: string; spotId?: string; page?: number; pageSize?: number } = {}) {
  const where = {
    ...(spotId ? { spotId } : {}),
    ...(search ? { spot: { name: { contains: search, mode: "insensitive" as const } } } : {}),
  }
  const [rows, total] = await Promise.all([
    prisma.spotTravelGuide.findMany({
      where,
      select: { id: true, isActive: true, estimatedTravelTime: true, spot: { select: { id: true, name: true } }, steps: { select: STEP_SELECT, orderBy: { order: "asc" } } },
      orderBy: { spot: { name: "asc" } },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.spotTravelGuide.count({ where }),
  ])
  const guides = rows.map((g) => ({ ...g, totalFare: totalFare(g.steps) }))
  return { guides, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) }
}

export async function getSpotTravelGuide(id: string) {
  return prisma.spotTravelGuide.findUnique({
    where: { id },
    select: { id: true, spotId: true, isActive: true, estimatedTravelTime: true, steps: { select: STEP_SELECT, orderBy: { order: "asc" } } },
  })
}

/** The active guide shown on a tourist spot's page, or null → "Travel Guide Not Available". */
export async function getActiveTravelGuideForSpot(spotId: string) {
  const g = await prisma.spotTravelGuide.findUnique({
    where: { spotId },
    select: { isActive: true, estimatedTravelTime: true, steps: { select: STEP_SELECT, orderBy: { order: "asc" } } },
  })
  if (!g || !g.isActive || g.steps.length === 0) return null
  return { ...g, totalFare: totalFare(g.steps) }
}

/** Spots for the form; those that already have a guide are marked (one guide per spot). */
export async function getTravelGuideFormOptions() {
  const [spots, routes] = await Promise.all([
    prisma.touristSpot.findMany({ where: { status: "PUBLISHED" }, select: { id: true, name: true, travelGuide: { select: { id: true } } }, orderBy: { name: "asc" } }),
    prisma.transportRoute.findMany({
      where: { isActive: true },
      select: { id: true, transportType: true, fare: true, fromSpot: { select: { name: true } }, toSpot: { select: { name: true } } },
      orderBy: [{ fromSpot: { name: "asc" } }, { toSpot: { name: "asc" } }],
    }),
  ])
  return {
    spots: spots.map((s) => ({ id: s.id, name: s.name, guideId: s.travelGuide?.id ?? null })),
    routes: routes.map((r) => ({ id: r.id, transportType: r.transportType, fare: r.fare, from: r.fromSpot.name, to: r.toSpot.name })),
  }
}

function stepRows(steps: SpotTravelGuideInput["steps"]) {
  return steps.map((s, i) => ({
    order: i + 1,
    transportType: s.transportType,
    instruction: s.instruction,
    boardingLocation: s.boardingLocation,
    dropOffLocation: s.dropOffLocation,
    fareRouteId: s.fareRouteId,
    // A linked route supplies the fare, so none is copied (no duplicate fare record)
    fare: s.fareRouteId ? null : s.fare,
  }))
}

export async function createSpotTravelGuide(data: SpotTravelGuideInput) {
  return prisma.spotTravelGuide.create({
    data: { spotId: data.spotId, estimatedTravelTime: data.estimatedTravelTime || null, isActive: data.isActive, steps: { create: stepRows(data.steps) } },
    select: { id: true },
  })
}

export async function updateSpotTravelGuide(id: string, data: SpotTravelGuideInput) {
  return prisma.$transaction([
    prisma.spotTravelGuideStep.deleteMany({ where: { guideId: id } }),
    prisma.spotTravelGuide.update({
      where: { id },
      data: { spotId: data.spotId, estimatedTravelTime: data.estimatedTravelTime || null, isActive: data.isActive, steps: { create: stepRows(data.steps) } },
      select: { id: true },
    }),
  ])
}

export async function deleteSpotTravelGuide(id: string) {
  await prisma.spotTravelGuide.delete({ where: { id } })
}

export async function spotSlugForGuide(id: string) {
  const g = await prisma.spotTravelGuide.findUnique({ where: { id }, select: { spot: { select: { slug: true } } } })
  return g?.spot.slug ?? null
}
