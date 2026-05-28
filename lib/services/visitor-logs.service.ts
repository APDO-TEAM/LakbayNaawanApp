import { prisma } from "@/lib/db/prisma"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"

export interface CreateVisitorLogData {
  spotId: string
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
}

export interface GetVisitorLogsParams {
  spotId?: string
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
} as const

export async function createVisitorLog(data: CreateVisitorLogData) {
  const headcount = Math.max(data.groupSize ?? 1, 1)

  const [log] = await prisma.$transaction([
    prisma.visitorLog.create({
      data: {
        spotId: data.spotId,
        visitorName: data.visitorName,
        groupSize: headcount,
        maleCount: data.maleCount,
        femaleCount: data.femaleCount,
        residence: data.residence,
        province: data.province,
        country: data.country,
        visitPurpose: data.visitPurpose,
        notes: data.notes,
        source: data.source ?? "MANUAL",
        qrCodeId: data.qrCodeId,
        userId: data.userId,
      },
      select: LOG_SELECT,
    }),
    prisma.touristSpot.update({
      where: { id: data.spotId },
      data: { visitCount: { increment: headcount } },
    }),
  ])

  // Notify the spot manager of the new visitor group
  const spot = await prisma.touristSpot.findUnique({
    where: { id: data.spotId },
    select: { name: true, managerId: true },
  })
  if (spot?.managerId) {
    const leader = data.visitorName?.trim() || "a group"
    await notifyAdminsAndManager(spot.managerId, {
      title: "New visitor check-in",
      message: `${leader} checked in at ${spot.name} (group of ${headcount}).`,
      type: "INFO",
      link: `/manager/visitors`,
    })
  }

  return log
}

export async function getVisitorLogs({
  spotId,
  search,
  source,
  dateFrom,
  dateTo,
  page = 1,
  pageSize = 20,
}: GetVisitorLogsParams = {}) {
  const where = {
    AND: [
      spotId ? { spotId } : {},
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
