import { prisma } from "@/lib/db/prisma"

export async function getActivities(includeInactive = false) {
  return prisma.activity.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: { _count: { select: { spots: true } } },
    orderBy: { name: "asc" },
  })
}

export async function createActivity(data: {
  name: string
  slug: string
  icon?: string
}) {
  return prisma.activity.create({ data })
}

export async function updateActivity(
  id: string,
  data: { name?: string; slug?: string; icon?: string; isActive?: boolean }
) {
  return prisma.activity.update({ where: { id }, data })
}
