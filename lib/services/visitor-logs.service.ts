import { findProvince } from "@/lib/constants/provinces"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import { saveOnce } from "@/lib/db/save-once"
import type { VisitType } from "@/lib/validations/visitor-log.schema"

export interface CreateVisitorLogData {
  spotId?: string | null
  accommodationId?: string | null
  visitType: VisitType
  visitorName?: string
  groupSize: number
  maleCount: number
  femaleCount: number
  residence?: string
  province?: string
  country?: string
  visitPurpose?: string
  notes?: string
  source?: string
  qrCodeId?: string
  userId?: string
  /** The form's submission key, so it's saved once (#155). */
  submissionKey?: string
}

export interface GetVisitorLogsParams {
  /** "spot:<id>" or "stay:<id>" — the All Establishments filter. */
  establishment?: string
  /** Limits to establishments this manager runs. */
  managerId?: string
  visitType?: string
  search?: string
  source?: string
  dateFrom?: string
  dateTo?: string
  page?: number
  pageSize?: number
}

const LOG_SELECT = {
  id: true,
  spotId: true,
  accommodationId: true,
  visitType: true,
  visitorName: true,
  groupSize: true,
  maleCount: true,
  femaleCount: true,
  residence: true,
  province: true,
  country: true,
  visitPurpose: true,
  source: true,
  notes: true,
  visitedAt: true,
  spot: { select: { id: true, name: true, slug: true } },
  accommodation: { select: { id: true, name: true, slug: true } },
} as const

/** The establishment shown for a record — the tourist spot when the place is both. */
/** Visitor logs of a permanently deleted tourist spot keep its name in their notes (#220). */
export const FORMER_SPOT_PREFIX = "Former tourist spot: "

export function establishmentName(log: { spot: { name: string } | null; accommodation: { name: string } | null; notes?: string | null }) {
  if (log.spot?.name) return log.spot.name
  if (log.accommodation?.name) return log.accommodation.name
  const former = log.notes?.startsWith(FORMER_SPOT_PREFIX) ? log.notes.slice(FORMER_SPOT_PREFIX.length).split(" · ")[0] : null
  return former ? `${former} (deleted)` : "—"
}

/** Which visit types a physical place offers: spot only, accommodation only, or both. */
export function visitTypesFor(place: { spotId: string | null; accommodationId: string | null }): VisitType[] {
  if (place.spotId && place.accommodationId) return ["TOURIST_SPOT", "ACCOMMODATION", "BOTH"]
  return place.spotId ? ["TOURIST_SPOT"] : ["ACCOMMODATION"]
}

const PLACE_SPOT = { id: true, name: true, slug: true, shortDesc: true, coverImage: true, barangay: true, status: true, managerId: true, category: { select: { name: true, color: true } } } as const
const PLACE_STAY = { id: true, name: true, slug: true, shortDesc: true, coverImage: true, barangay: true, status: true, managerId: true, spotId: true } as const

/**
 * The physical place behind a Visitor Check-In QR (Revision Report v3 §10.1):
 * a published tourist spot (plus the accommodation at the same place, if any),
 * or a published accommodation on its own. Dining never has a check-in.
 */
export async function resolveCheckInPlace(slug: string) {
  let spot = await prisma.touristSpot.findUnique({ where: { slug }, select: PLACE_SPOT })
  if (spot?.status !== "PUBLISHED") spot = null
  const stay = spot
    ? await prisma.accommodation.findFirst({ where: { spotId: spot.id, status: "PUBLISHED" }, select: PLACE_STAY, orderBy: { createdAt: "asc" } })
    : await prisma.accommodation.findFirst({ where: { slug, status: "PUBLISHED" }, select: PLACE_STAY })
  if (!spot && stay?.spotId) {
    // An accommodation that is part of a tourist spot checks in at that place
    const linked = await prisma.touristSpot.findUnique({ where: { id: stay.spotId }, select: PLACE_SPOT })
    if (linked?.status === "PUBLISHED") spot = linked
  }
  if (!spot && !stay) return null
  const main = spot ?? stay!
  return {
    spotId: spot?.id ?? null,
    accommodationId: stay?.id ?? null,
    name: main.name,
    slug: main.slug,
    shortDesc: main.shortDesc,
    coverImage: main.coverImage ?? stay?.coverImage ?? null,
    barangay: main.barangay,
    color: spot?.category?.color ?? null,
    category: spot?.category?.name ?? null,
    managerIds: [...new Set([spot?.managerId, stay?.managerId].filter((m): m is string => !!m))],
  }
}

/**
 * The physical places a manager can log visitors for: each of their tourist spots
 * (with the accommodation at the same place), and each accommodation of theirs
 * that is not part of one of their spots. Admins see every place.
 */
export async function getManagerCheckInPlaces(managerId: string | null) {
  const where = managerId ? { managerId } : {}
  const [spots, stays] = await Promise.all([
    prisma.touristSpot.findMany({ where, select: { id: true, name: true, accommodations: { select: { id: true }, take: 1, orderBy: { createdAt: "asc" } } }, orderBy: { name: "asc" } }),
    prisma.accommodation.findMany({ where, select: { id: true, name: true, spotId: true }, orderBy: { name: "asc" } }),
  ])
  const spotIds = new Set(spots.map((s) => s.id))
  const places = [
    ...spots.map((s) => ({ spotId: s.id as string | null, accommodationId: (s.accommodations[0]?.id ?? null) as string | null, name: s.name })),
    ...stays.filter((a) => !a.spotId || !spotIds.has(a.spotId)).map((a) => ({ spotId: null as string | null, accommodationId: a.id as string | null, name: a.name })),
  ]
  return places.map((p) => ({ ...p, key: p.spotId ? `spot:${p.spotId}` : `stay:${p.accommodationId}`, visitTypes: visitTypesFor(p) }))
}

export type ManagerCheckInPlace = Awaited<ReturnType<typeof getManagerCheckInPlaces>>[number]

export type CheckInPlace = NonNullable<Awaited<ReturnType<typeof resolveCheckInPlace>>>

export async function createVisitorLog(data: CreateVisitorLogData) {
  const headcount = Math.max(data.groupSize ?? 1, 1)
  const spotId = data.visitType === "ACCOMMODATION" ? null : data.spotId ?? null
  const accommodationId = data.visitType === "TOURIST_SPOT" ? null : data.accommodationId ?? null
  if ((data.visitType !== "ACCOMMODATION" && !spotId) || (data.visitType !== "TOURIST_SPOT" && !accommodationId)) {
    throw new Error("This visit type is not available for this establishment.")
  }

  // The log and the spot's visit count are saved together, once (#155)
  const { record: log, alreadySaved } = await saveOnce(
    data.submissionKey,
    (key) => prisma.visitorLog.findUnique({ where: { submissionKey: key }, select: LOG_SELECT }),
    async () => (await prisma.$transaction([
    prisma.visitorLog.create({
      data: {
        submissionKey: data.submissionKey,
        spotId,
        accommodationId,
        visitType: data.visitType,
        visitorName: data.visitorName,
        groupSize: headcount,
        maleCount: data.maleCount,
        femaleCount: data.femaleCount,
        residence: data.residence,
        province: findProvince(data.province) ?? (data.province?.trim() || null), // the listed spelling (#324)
        country: data.country,
        visitPurpose: data.visitPurpose,
        notes: data.notes,
        source: data.source ?? "MANUAL",
        qrCodeId: data.qrCodeId,
        userId: data.userId,
      },
      select: LOG_SELECT,
    }),
    ...(spotId ? [prisma.touristSpot.update({ where: { id: spotId }, data: { visitCount: { increment: headcount } } })] : []),
  ]))[0])

  // The callers send the one notification: QR check-in (admins + managers) or manual log (admins) (#136)
  return Object.assign(log, { alreadySaved })
}

/** The shared where-clause for Visitor Records and its summary stats. */
export function visitorLogWhere({ establishment, managerId, visitType, search, source, dateFrom, dateTo }: GetVisitorLogsParams): Prisma.VisitorLogWhereInput {
  const [kind, id] = establishment?.split(":") ?? []
  return {
    AND: [
      kind === "spot" && id ? { spotId: id } : kind === "stay" && id ? { accommodationId: id } : {},
      managerId ? { OR: [{ spot: { managerId } }, { accommodation: { managerId } }] } : {},
      visitType && visitType !== "ALL" ? { visitType } : {},
      search
        ? {
            OR: [
              { visitorName: { contains: search, mode: "insensitive" as const } },
              { residence: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      source && source !== "ALL" ? { source } : {},
      dateFrom ? { visitedAt: { gte: new Date(dateFrom) } } : {},
      dateTo ? { visitedAt: { lte: new Date(dateTo + "T23:59:59") } } : {},
    ],
  }
}

export async function getVisitorLogs({ page = 1, pageSize = 20, ...filters }: GetVisitorLogsParams = {}) {
  const where = visitorLogWhere(filters)

  const [logs, total] = await Promise.all([
    prisma.visitorLog.findMany({
      where,
      select: LOG_SELECT,
      orderBy: { visitedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.visitorLog.count({ where }),
  ])

  return { logs, total, totalPages: Math.ceil(total / pageSize) }
}

/** Records per visit type for the summary cards. */
export async function getVisitTypeCounts(where: Prisma.VisitorLogWhereInput) {
  const rows = await prisma.visitorLog.groupBy({ by: ["visitType"], where, _count: { id: true } })
  const count = (t: VisitType) => rows.find((r) => r.visitType === t)?._count.id ?? 0
  return { TOURIST_SPOT: count("TOURIST_SPOT"), ACCOMMODATION: count("ACCOMMODATION"), BOTH: count("BOTH") }
}

/** Tourist spots and accommodations for the All Establishments filter. */
export async function getCheckInEstablishmentOptions(managerId?: string) {
  const where = managerId ? { managerId } : {}
  const [spots, stays] = await Promise.all([
    prisma.touristSpot.findMany({ where, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.accommodation.findMany({ where, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])
  return [
    ...spots.map((s) => ({ value: `spot:${s.id}`, label: `${s.name} (Tourist Spot)` })),
    ...stays.map((a) => ({ value: `stay:${a.id}`, label: `${a.name} (Accommodation)` })),
  ]
}

export async function getVisitorLogStats(spotId: string) {
  const [total, bySource] = await Promise.all([
    prisma.visitorLog.count({ where: { spotId } }),
    prisma.visitorLog.groupBy({
      by: ["source"],
      where: { spotId },
      _count: { id: true },
    }),
  ])

  return { total, bySource }
}
