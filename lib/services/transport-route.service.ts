import { prisma } from "@/lib/db/prisma"
import type { TransportType } from "@prisma/client"
import { SHOWN_ROUTE_TYPES, type RouteFaresInput } from "@/lib/validations/transport-route.schema"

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
    // Itineraries don't use Tricycle fares (#393), so one doesn't count as this leg's fare (#405)
    prisma.transportRoute.findMany({ where: { isActive: true, transportType: { not: "TRICYCLE" } }, select: { fromSpotId: true, toSpotId: true, isBidirectional: true } }),
  ])
  const priced = new Set(routes.flatMap((r) => [`${r.fromSpotId}|${r.toSpotId}`, ...(r.isBidirectional ? [`${r.toSpotId}|${r.fromSpotId}`] : [])]))
  return missing.filter((m) => !priced.has(`${m.fromSpotId}|${m.toSpotId}`))
}

// ─── #380: grouped rows, filters, several From locations, missing fares in bulk ──────────────────

export interface RouteFare { id: string; transportType: TransportType; fare: number; isBidirectional: boolean; isActive: boolean }
export interface RouteGroup {
  key: string
  fromSpot: { id: string; name: string; lat: number; lng: number }
  toSpot: { id: string; name: string; lat: number; lng: number }
  fares: RouteFare[]
}

const isShown = (t: TransportType) => (SHOWN_ROUTE_TYPES as readonly string[]).includes(t)

/**
 * Every fare with the same From and To is one row (#405). The way back is a row of its own, since its
 * fares can differ. Outdated ride types (Tricycle) aren't shown.
 */
export function groupRoutes(routes: Awaited<ReturnType<typeof getTransportRoutes>>["routes"]): RouteGroup[] {
  const groups = new Map<string, RouteGroup>()
  for (const r of routes) {
    if (!isShown(r.transportType)) continue
    const key = `${r.fromSpotId}|${r.toSpotId}`
    const fare: RouteFare = { id: r.id, transportType: r.transportType, fare: r.fare, isBidirectional: r.isBidirectional, isActive: r.isActive }
    const g = groups.get(key)
    if (g) g.fares.push(fare)
    else groups.set(key, { key, fromSpot: r.fromSpot, toSpot: r.toSpot, fares: [fare] })
  }
  const order = (t: TransportType) => (SHOWN_ROUTE_TYPES as readonly string[]).indexOf(t)
  for (const g of groups.values()) g.fares.sort((a, b) => order(a.transportType) - order(b.transportType))
  return [...groups.values()].sort((a, b) => a.fromSpot.name.localeCompare(b.fromSpot.name) || a.toSpot.name.localeCompare(b.toSpot.name))
}

export interface RouteFilters { search?: string; from?: string; to?: string; type?: TransportType }

/** Active or deactivated routes as grouped rows, filtered and paged */
export async function getRouteGroups(f: RouteFilters & { isActive: boolean; page?: number; pageSize?: number }) {
  const { routes } = await getTransportRoutes({ search: f.search, isActive: f.isActive, page: 1, pageSize: 5000 })
  let groups = groupRoutes(routes)
  if (f.from) groups = groups.filter((g) => g.fromSpot.id === f.from)
  if (f.to) groups = groups.filter((g) => g.toSpot.id === f.to)
  if (f.type) groups = groups.filter((g) => g.fares.some((x) => x.transportType === f.type))
  const pageSize = f.pageSize ?? 10, totalPages = Math.max(1, Math.ceil(groups.length / pageSize))
  // Past the last page (e.g. its only row was just deactivated) shows the last page
  const page = Math.min(Math.max(1, f.page ?? 1), totalPages)
  return { groups: groups.slice((page - 1) * pageSize, page * pageSize), total: groups.length, totalPages, page }
}

/** Add Route with several From and To locations (#380): every From × To × ride type, duplicates skipped */
export async function saveTransportRouteBatch(data: { fromSpotIds: string[]; toSpotIds: string[]; transportTypes: TransportType[]; fare: number; isBidirectional: boolean; isActive: boolean }) {
  let created = 0, updated = 0
  const duplicates: { from: string; to: string; type: TransportType; deactivated: boolean }[] = []
  const names = new Map((await prisma.touristSpot.findMany({ where: { id: { in: data.fromSpotIds } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]))
  for (const from of data.fromSpotIds) {
    const toSpotIds = data.toSpotIds.filter((t) => t !== from)
    if (!toSpotIds.length) continue
    const r = await saveTransportRoutes({ fromSpotId: from, toSpotIds, transportTypes: data.transportTypes, fare: data.fare, isBidirectional: data.isBidirectional, isActive: data.isActive })
    created += r.created; updated += r.updated
    duplicates.push(...r.duplicates.map((d) => ({ from: names.get(from) ?? "", to: d.to, type: d.type, deactivated: d.deactivated })))
  }
  return { created, updated, duplicates }
}

/**
 * Edit a grouped route (#405): each ride type keeps its own fare, direction and status. Only fares that
 * changed are written, ones not sent stay as they are, and nothing is deleted. A new ride type is added
 * unless the way back already has it (`duplicates`).
 */
export async function updateRouteFares({ fromSpotId, toSpotId, fares }: RouteFaresInput) {
  const rows = await prisma.transportRoute.findMany({
    where: { OR: [{ fromSpotId, toSpotId }, { fromSpotId: toSpotId, toSpotId: fromSpotId }] },
    select: { id: true, fromSpotId: true, transportType: true, fare: true, isBidirectional: true, isActive: true },
  })
  if (!rows.some((r) => r.fromSpotId === fromSpotId)) throw new Error("Route not found")
  const duplicates: TransportType[] = []
  const changed: { id: string; transportType: TransportType; before: object | null; after: object }[] = []
  await prisma.$transaction(async (tx) => {
    for (const f of fares) {
      const after = { fare: f.transportType === "WALKING" ? 0 : f.fare, isBidirectional: f.isBidirectional, isActive: f.isActive }
      const row = rows.find((r) => r.fromSpotId === fromSpotId && r.transportType === f.transportType)
      if (row) {
        if (row.fare === after.fare && row.isBidirectional === after.isBidirectional && row.isActive === after.isActive) continue
        await tx.transportRoute.update({ where: { id: row.id }, data: after })
        changed.push({ id: row.id, transportType: f.transportType, before: { fare: row.fare, isBidirectional: row.isBidirectional, isActive: row.isActive }, after })
      } else if (rows.some((r) => r.transportType === f.transportType)) {
        duplicates.push(f.transportType)
      } else {
        const made = await tx.transportRoute.create({ data: { fromSpotId, toSpotId, transportType: f.transportType, ...after }, select: { id: true } })
        changed.push({ id: made.id, transportType: f.transportType, before: null, after })
      }
    }
  })
  const active = fares.filter((f) => f.isActive && !duplicates.includes(f.transportType))
  if (active.length) await clearMissingFareRoutes(fromSpotId, toSpotId, active.some((f) => f.isBidirectional))
  return { changed, duplicates }
}

/** Set Fare for several missing routes at once (#380): each row its own fare, ride types and direction */
export async function saveMissingFares(rows: { fromSpotId: string; toSpotId: string; transportTypes: TransportType[]; fare: number; isBidirectional: boolean }[]) {
  let created = 0
  const duplicates: { from: string; to: string; type: TransportType }[] = []
  for (const row of rows) {
    const r = await saveTransportRoutes({ fromSpotId: row.fromSpotId, toSpotIds: [row.toSpotId], transportTypes: row.transportTypes, fare: row.fare, isBidirectional: row.isBidirectional, isActive: true })
    created += r.created
    duplicates.push(...r.duplicates.map((d) => ({ from: row.fromSpotId, to: d.to, type: d.type })))
    // Registered (now, or already) for this leg: it no longer needs a fare
    await clearMissingFareRoutes(row.fromSpotId, row.toSpotId, row.isBidirectional)
  }
  return { created, duplicates }
}

export async function setRouteGroupActive(ids: string[], isActive: boolean) {
  await prisma.transportRoute.updateMany({ where: { id: { in: ids } }, data: { isActive } })
}

/** Places for the route forms, with their map position (preview distance) (#380) */
export async function getRouteSpotOptions() {
  return prisma.touristSpot.findMany({ select: { id: true, name: true, lat: true, lng: true }, orderBy: { name: "asc" } })
}

/** Every registered route (any status) — the form's preview marks the ones that already exist */
export async function getRouteKeys() {
  const rows = await prisma.transportRoute.findMany({ select: { fromSpotId: true, toSpotId: true, transportType: true, isActive: true } })
  return rows.map((r) => ({ from: r.fromSpotId, to: r.toSpotId, type: r.transportType as string, isActive: r.isActive }))
}

/** The route a fare belongs to, with all its fares in any status, and the ride types the way back already has (Edit, #405) */
export async function getRouteGroupOf(id: string) {
  const r = await prisma.transportRoute.findUnique({ where: { id }, select: { fromSpotId: true, toSpotId: true, fromSpot: ROUTE_SELECT.fromSpot, toSpot: ROUTE_SELECT.toSpot } })
  if (!r) return null
  const [rows, back] = await Promise.all([
    prisma.transportRoute.findMany({ where: { fromSpotId: r.fromSpotId, toSpotId: r.toSpotId }, select: ROUTE_SELECT }),
    prisma.transportRoute.findMany({ where: { fromSpotId: r.toSpotId, toSpotId: r.fromSpotId }, select: { transportType: true } }),
  ])
  return { fromSpot: r.fromSpot, toSpot: r.toSpot, fares: groupRoutes(rows)[0]?.fares ?? [], reverseTypes: back.map((b) => b.transportType) }
}
