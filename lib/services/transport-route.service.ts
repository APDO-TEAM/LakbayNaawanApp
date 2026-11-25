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

/**
 * Register one fare for several destinations and ride types at once (#240): every To location × ride
 * type becomes its own route. A combination that's already registered (either direction) is left
 * as it is — no duplicates and no fare is overwritten. Walking is always free. When `keep` is given
 * (Edit), that route is updated to the first combination it still matches instead of a new one.
 */
export async function saveTransportRoutes(data: {
  fromSpotId: string; toSpotIds: string[]; transportTypes: TransportType[]; fare: number; isBidirectional: boolean; isActive: boolean
}, keep?: { id: string }) {
  const existing = await prisma.transportRoute.findMany({
    where: { OR: [{ fromSpotId: data.fromSpotId, toSpotId: { in: data.toSpotIds } }, { toSpotId: data.fromSpotId, fromSpotId: { in: data.toSpotIds } }] },
    select: { id: true, fromSpotId: true, toSpotId: true, transportType: true, isActive: true, toSpot: { select: { name: true } }, fromSpot: { select: { name: true } } },
  })
  const taken = (to: string, t: TransportType) => existing.find((r) => r.id !== keep?.id && r.transportType === t &&
    ((r.fromSpotId === data.fromSpotId && r.toSpotId === to) || (r.toSpotId === data.fromSpotId && r.fromSpotId === to)))
  const combos = data.toSpotIds.flatMap((to) => data.transportTypes.map((t) => ({ to, t })))
  let created = 0, updated = 0
  // #332: the combinations already registered (each with whether it is deactivated), to tell the Admin
  const skipped: { to: string; type: TransportType; deactivated: boolean }[] = []
  await prisma.$transaction(async (tx) => {
    let kept = !keep
    for (const { to, t } of combos) {
      const dup = taken(to, t)
      if (dup) {
        const other = dup.fromSpotId === data.fromSpotId ? dup.toSpot.name : dup.fromSpot.name
        skipped.push({ to: other, type: t, deactivated: !dup.isActive })
        continue
      }
      const row = { fromSpotId: data.fromSpotId, toSpotId: to, transportType: t, fare: t === "WALKING" ? 0 : data.fare, isBidirectional: data.isBidirectional, isActive: data.isActive }
      if (!kept) { await tx.transportRoute.update({ where: { id: keep!.id }, data: row }); kept = true; updated++ }
      else { await tx.transportRoute.create({ data: row }); created++ }
    }
  })
  for (const to of data.toSpotIds) if (data.isActive) await clearMissingFareRoutes(data.fromSpotId, to, data.isBidirectional)
  return { created, updated, skipped: skipped.length, duplicates: skipped }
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
