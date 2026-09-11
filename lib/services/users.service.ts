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

// Records referencing a user with an onDelete: RESTRICT relation — a hard
// delete must be blocked while any of these exist, so real activity history
// is never silently destroyed.
export async function getUserDeletionBlockers(id: string) {
  const [visitorLogs, feedbacks, itineraries, auditLogs, managedSpots] = await Promise.all([
    prisma.visitorLog.count({ where: { userId: id } }),
    prisma.feedback.count({ where: { userId: id } }),
    prisma.itinerary.count({ where: { userId: id } }),
    prisma.auditLog.count({ where: { userId: id } }),
    prisma.touristSpot.count({ where: { managerId: id } }),
  ])
  return {
    visitorLogs, feedbacks, itineraries, auditLogs, managedSpots,
    total: visitorLogs + feedbacks + itineraries + auditLogs + managedSpots,
  }
}

export async function deleteUser(id: string) {
  const blockers = await getUserDeletionBlockers(id)
  if (blockers.total > 0) {
    throw new Error(
      `Cannot delete — this user has ${blockers.visitorLogs} visitor log(s), ${blockers.feedbacks} feedback entr(y/ies), ${blockers.itineraries} saved itinerar(y/ies), ${blockers.auditLogs} audit log entr(y/ies), and manages ${blockers.managedSpots} tourist spot(s). Reassign or remove those first.`
    )
  }
  return prisma.user.delete({ where: { id } })
}
