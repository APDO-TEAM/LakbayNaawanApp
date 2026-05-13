import { prisma } from "@/lib/db/prisma"

export interface CategoryListItem {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  color: string
  isActive: boolean
  _count: { spots: number }
}

export async function getCategories(includeInactive = false) {
  return prisma.category.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: { _count: { select: { spots: true } } },
    orderBy: { name: "asc" },
  }) as Promise<CategoryListItem[]>
}

export async function getCategoryById(id: string) {
  return prisma.category.findUnique({ where: { id } })
}

export async function createCategory(data: {
  name: string
  slug: string
  description?: string
  icon?: string
  color?: string
}) {
  return prisma.category.create({ data })
}

export async function updateCategory(
  id: string,
  data: {
    name?: string
    slug?: string
    description?: string
    icon?: string
    color?: string
    isActive?: boolean
  }
) {
  return prisma.category.update({ where: { id }, data })
}
