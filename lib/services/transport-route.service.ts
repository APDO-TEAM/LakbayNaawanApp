import { prisma } from "@/lib/db/prisma"
import type { TransportType } from "@prisma/client"

const ROUTE_SELECT = {
  id: true,
  fromSpotId: true,
  toSpotId: true,
  transportType: true,
  fare: true,
  isActive: true,
  createdAt: true,
  fromSpot: { select: { id: true, name: true } },
  toSpot: { select: { id: true, name: true } },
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
  isActive?: boolean
}) {
  return prisma.transportRoute.create({ data, select: ROUTE_SELECT })
}

export async function updateTransportRoute(
  id: string,
  data: Partial<{
    fromSpotId: string
    toSpotId: string
    transportType: TransportType
    fare: number
    isActive: boolean
  }>
) {
  return prisma.transportRoute.update({ where: { id }, data, select: ROUTE_SELECT })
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
