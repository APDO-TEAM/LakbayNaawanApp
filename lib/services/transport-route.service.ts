import { prisma } from "@/lib/db/prisma"
import type { TransportType } from "@prisma/client"

const ROUTE_SELECT = {
  id: true,
  fromSpotId: true,
  toSpotId: true,
  transportType: true,
  fare: true,
  isBidirectional: true,
  isActive: true,
  createdAt: true,
  fromSpot: { select: { id: true, name: true, lat: true, lng: true } },
  toSpot: { select: { id: true, name: true, lat: true, lng: true } },
} as const

export interface GetRoutesParams {
  search?: string
  isActive?: boolean | "ALL"
  page?: number
  pageSize?: number
}

export async function getTransportRoutes({
  search,
  isActive = "ALL",
  page = 1,
  pageSize = 20,
}: GetRoutesParams = {}) {
  const where = {
    AND: [
      isActive !== "ALL" ? { isActive } : {},
      search
        ? {
            OR: [
              { fromSpot: { name: { contains: search, mode: "insensitive" as const } } },
              { toSpot: { name: { contains: search, mode: "insensitive" as const } } },
            ],
          }
        : {},
    ],
  }

  const [routes, total] = await Promise.all([
    prisma.transportRoute.findMany({
      where,
      select: ROUTE_SELECT,
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.transportRoute.count({ where }),
  ])

  return { routes, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getTransportRouteById(id: string) {
  return prisma.transportRoute.findUnique({ where: { id }, select: ROUTE_SELECT })
}

export async function createTransportRoute(data: {
  fromSpotId: string
  toSpotId: string
  transportType: TransportType
  fare: number
  isBidirectional?: boolean
  isActive?: boolean
}) {
  const route = await prisma.transportRoute.create({ data, select: ROUTE_SELECT })
  await clearMissingFareRoutes(data.fromSpotId, data.toSpotId, data.isBidirectional ?? true)
  return route
}

export async function updateTransportRoute(
  id: string,
  data: Partial<{
    fromSpotId: string
    toSpotId: string
    transportType: TransportType
    fare: number
    isBidirectional: boolean
    isActive: boolean
  }>
) {
  const route = await prisma.transportRoute.update({ where: { id }, data, select: ROUTE_SELECT })
  if (route.isActive) await clearMissingFareRoutes(route.fromSpotId, route.toSpotId, route.isBidirectional)
  return route
}

export async function setTransportRouteActive(id: string, isActive: boolean) {
  return prisma.transportRoute.update({
    where: { id },
    data: { isActive },
    select: { id: true, isActive: true },
  })
}

export async function deleteTransportRoute(id: string) {
  return prisma.transportRoute.delete({ where: { id } })
}

// ─── Routes Needing Fare Information (#134) ──────────────────────────────────

export type MissingLeg = { fromSpotId: string; toSpotId: string; distanceKm: number | null; transportType: TransportType | null }

/** Remembers legs a generated itinerary used without a registered fare. Never fails the itinerary. */
export async function recordMissingFareRoutes(legs: MissingLeg[]) {
  const unique = [...new Map(legs.map((l) => [`${l.fromSpotId}|${l.toSpotId}`, l])).values()]
  await Promise.all(
    unique.map((l) =>
      prisma.missingFareRoute.upsert({
        where: { fromSpotId_toSpotId: { fromSpotId: l.fromSpotId, toSpotId: l.toSpotId } },
        create: { fromSpotId: l.fromSpotId, toSpotId: l.toSpotId, distanceKm: l.distanceKm, transportType: l.transportType },
        update: { distanceKm: l.distanceKm, lastSeenAt: new Date(), timesSeen: { increment: 1 }, ...(l.transportType ? { transportType: l.transportType } : {}) },
      })
    )
  ).catch((err) => console.error("[fares] failed to record missing fare routes", err))
}

async function clearMissingFareRoutes(fromSpotId: string, toSpotId: string, bothWays: boolean) {
  await prisma.missingFareRoute.deleteMany({
    where: { OR: [{ fromSpotId, toSpotId }, ...(bothWays ? [{ fromSpotId: toSpotId, toSpotId: fromSpotId }] : [])] },
  })
}

/** Missing legs that still have no active fare in that direction (directly, or as another route's reverse). */
export async function getMissingFareRoutes() {
  const [missing, routes] = await Promise.all([
    prisma.missingFareRoute.findMany({
      select: {
        id: true, fromSpotId: true, toSpotId: true, distanceKm: true, transportType: true, timesSeen: true, lastSeenAt: true,
        fromSpot: { select: { name: true } },
        toSpot: { select: { name: true } },
      },
      orderBy: [{ timesSeen: "desc" }, { lastSeenAt: "desc" }],
    }),
    prisma.transportRoute.findMany({ where: { isActive: true }, select: { fromSpotId: true, toSpotId: true, isBidirectional: true } }),
  ])
  const priced = new Set(routes.flatMap((r) => [`${r.fromSpotId}|${r.toSpotId}`, ...(r.isBidirectional ? [`${r.toSpotId}|${r.fromSpotId}`] : [])]))
  return missing.filter((m) => !priced.has(`${m.fromSpotId}|${m.toSpotId}`))
}
