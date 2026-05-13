import { prisma } from "@/lib/db/prisma"

export async function getAmenities(includeInactive = false) {
  return prisma.amenity.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: { _count: { select: { spots: true } } },
    orderBy: { name: "asc" },
  })
}

export async function createAmenity(data: {
  name: string
  slug: string
  icon?: string
}) {
  return prisma.amenity.create({ data })
}

export async function updateAmenity(
  id: string,
  data: { name?: string; slug?: string; icon?: string; isActive?: boolean }
) {
  return prisma.amenity.update({ where: { id }, data })
}
