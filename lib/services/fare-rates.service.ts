import { prisma } from "@/lib/db/prisma"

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
