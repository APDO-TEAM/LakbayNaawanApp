import { prisma } from "@/lib/db/prisma"

export async function getDiningTags(includeInactive = false) {
  return prisma.diningTag.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: { _count: { select: { dining: true } } },
    orderBy: { name: "asc" },
  })
}

export async function createDiningTag(data: {
  name: string
  slug: string
  icon?: string
}) {
  return prisma.diningTag.create({ data })
}

export async function updateDiningTag(
  id: string,
  data: { name?: string; slug?: string; icon?: string; isActive?: boolean }
) {
  return prisma.diningTag.update({ where: { id }, data })
}
