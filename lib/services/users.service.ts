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
  managedDining: { id: string; name: string }[]
  managedAccommodations: { id: string; name: string }[]
}

export type EstablishmentType = "TOURIST_SPOT" | "DINING" | "ACCOMMODATION"

export interface GetUsersParams {
  search?: string
  role?: UserRole | "ALL"
  status?: UserStatus | "ALL"
  establishmentType?: EstablishmentType | "ALL"
  page?: number
  pageSize?: number
}

export async function getUsers({
  search,
  role,
  status,
  establishmentType,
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
      // Managers with at least one establishment of that type
      establishmentType === "TOURIST_SPOT" ? { managedSpots: { some: {} } } : {},
      establishmentType === "DINING" ? { managedDining: { some: {} } } : {},
      establishmentType === "ACCOMMODATION" ? { managedAccommodations: { some: {} } } : {},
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
        managedSpots: { select: { id: true, name: true }, orderBy: { name: "asc" } },
        managedDining: { select: { id: true, name: true }, orderBy: { name: "asc" } },
        managedAccommodations: { select: { id: true, name: true }, orderBy: { name: "asc" } },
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

// Informational only — these relations are all onDelete: SetNull at the DB
// level (VisitorLog/Feedback/Itinerary/AuditLog.userId, TouristSpot.managerId),
// so deleting a user never fails or destroys this history; it just detaches
// it (kept, but no longer attributed to this account). Surfaced so the
// delete confirmation can tell the admin what will be unlinked.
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

/** Manager accounts are deactivated, never deleted: their record and establishments stay (#166). */
export async function setManagerStatus(id: string, status: "ACTIVE" | "INACTIVE") {
  const user = await prisma.user.findUnique({ where: { id }, select: { role: true } })
  if (!user) throw new Error("Account not found.")
  if (user.role !== "MANAGER") throw new Error("Only Manager accounts can be activated or deactivated.")
  return prisma.user.update({ where: { id }, data: { status }, select: { id: true, name: true, email: true, status: true } })
}
