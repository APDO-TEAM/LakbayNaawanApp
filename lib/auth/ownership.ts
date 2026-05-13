import { prisma } from "@/lib/db/prisma"
import { requireManager } from "@/lib/auth/require-manager"
import type { UserRole } from "@/types/user"

export async function getManagerSpot() {
  const session = await requireManager()
  const role = session.user.role as UserRole

  // Admins have no assigned spot
  if (role === "ADMIN") return null

  return prisma.touristSpot.findFirst({
    where: { managerId: session.user.id },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      status: true,
      address: true,
      barangay: true,
      category: { select: { id: true, name: true, color: true, icon: true } },
      visitCount: true,
      rating: true,
      reviewCount: true,
    },
  })
}

export async function verifySpotOwnership(spotId: string): Promise<boolean> {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return true

  const spot = await prisma.touristSpot.findFirst({
    where: { id: spotId, managerId: session.user.id },
    select: { id: true },
  })

  return spot !== null
}
