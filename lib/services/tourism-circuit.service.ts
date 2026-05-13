import { prisma } from "@/lib/db/prisma"

export async function getCircuits(publishedOnly = false) {
  return prisma.tourismCircuit.findMany({
    where: publishedOnly ? { isPublished: true } : undefined,
    include: {
      stops: {
        where: { isActive: true },
        include: {
          spot: {
            select: {
              id: true,
              name: true,
              slug: true,
              coverImage: true,
              address: true,
              category: { select: { name: true, color: true } },
            },
          },
        },
        orderBy: { sequence: "asc" },
      },
      _count: { select: { stops: true } },
    },
    orderBy: { name: "asc" },
  })
}

export async function getCircuitById(id: string) {
  return prisma.tourismCircuit.findUnique({
    where: { id },
    include: {
      stops: {
        include: {
          spot: {
            select: {
              id: true,
              name: true,
              slug: true,
              coverImage: true,
              address: true,
              status: true,
              category: { select: { name: true, color: true } },
            },
          },
        },
        orderBy: { sequence: "asc" },
      },
    },
  })
}

export async function createCircuit(data: {
  name: string
  slug: string
  description?: string
  color?: string
}) {
  return prisma.tourismCircuit.create({ data })
}

export async function updateCircuit(
  id: string,
  data: Partial<{
    name: string
    slug: string
    description: string
    color: string
    isPublished: boolean
    coverImage: string
  }>
) {
  return prisma.tourismCircuit.update({ where: { id }, data })
}

export async function upsertCircuitStops(
  circuitId: string,
  stops: { spotId: string; sequence: number; notes?: string }[]
) {
  await prisma.tourismCircuitStop.deleteMany({ where: { circuitId } })
  if (stops.length === 0) return
  await prisma.tourismCircuitStop.createMany({
    data: stops.map((s) => ({ circuitId, ...s })),
  })
}
