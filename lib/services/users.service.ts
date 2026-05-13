import { prisma } from "@/lib/db/prisma"
import type { UserRole, UserStatus } from "@/types/user"

export interface UserListItem {
  id: string
  name: string | null
  email: string
  role: UserRole
  status: UserStatus
  createdAt: Date
  managedSpots: { id: string; name: string }[]
}

export interface GetUsersParams {
  search?: string
  role?: UserRole | "ALL"
  status?: UserStatus | "ALL"
  page?: number
  pageSize?: number
}

export async function getUsers({
  search,
  role,
  status,
  page = 1,
  pageSize = 20,
}: GetUsersParams = {}): Promise<{
  users: UserListItem[]
  total: number
  totalPages: number
}> {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      role && role !== "ALL" ? { role } : {},
      status && status !== "ALL" ? { status } : {},
    ],
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        managedSpots: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ])

  return {
    users: users as UserListItem[],
    total,
    totalPages: Math.ceil(total / pageSize),
  }
}
