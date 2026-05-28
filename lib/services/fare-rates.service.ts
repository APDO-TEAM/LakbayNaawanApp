import { prisma } from "@/lib/db/prisma"
import type { TransportType } from "@prisma/client"

export async function getTransportFares(activeOnly = true) {
  return prisma.transportFare.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ originName: "asc" }, { destinationName: "asc" }],
  })
}

export async function createTransportFare(data: {
  originName: string
  destinationName: string
  originLat?: number
  originLng?: number
  destLat?: number
  destLng?: number
  transportType: TransportType
  baseFare: number
  farePerPerson?: number
  durationMinutes?: number
  distanceKm?: number
  notes?: string
}) {
  return prisma.transportFare.create({ data })
}

export async function updateTransportFare(
  id: string,
  data: Partial<{
    originName: string
    destinationName: string
    transportType: TransportType
    baseFare: number
    farePerPerson: number
    durationMinutes: number
    distanceKm: number
    notes: string
    isActive: boolean
  }>
) {
  return prisma.transportFare.update({ where: { id }, data })
}

// Spot-level fare rates (e.g., Adult ₱50)
export async function getSpotFareRates(spotId: string) {
  return prisma.fareRate.findMany({
    where: { spotId, isActive: true },
    orderBy: { createdAt: "asc" },
  })
}

export async function upsertSpotFareRates(
  spotId: string,
  rates: { id?: string; label: string; amount: number; description?: string }[]
) {
  // Delete existing then re-create for simplicity
  await prisma.fareRate.deleteMany({ where: { spotId } })
  if (rates.length === 0) return []
  return prisma.fareRate.createMany({
    data: rates.map((r) => ({
      spotId,
      label: r.label,
      amount: r.amount,
      description: r.description,
    })),
  })
}
