import { prisma } from "@/lib/db/prisma"

export type ManagerCleanup = "deleted" | "deactivated" | "kept" | "none"

/**
 * After an establishment is permanently deleted (#285): its Manager account goes too when it manages
 * nothing else (tourist spots, dining or accommodations). The account's sessions end with it, so it can no
 * longer sign in or open the Manager Portal. A manager with other establishments keeps the account.
 * If the account can't be deleted (records that must stay point to it), it is deactivated and its
 * password removed instead, which has the same effect for signing in.
 */
export async function removeManagerIfOrphaned(managerId: string | null | undefined): Promise<ManagerCleanup> {
  if (!managerId) return "none"
  const manager = await prisma.user.findUnique({ where: { id: managerId }, select: { role: true } })
  if (!manager || manager.role !== "MANAGER") return "none"
  const [spots, dining, stays] = await Promise.all([
    prisma.touristSpot.count({ where: { managerId } }),
    prisma.diningEstablishment.count({ where: { managerId } }),
    prisma.accommodation.count({ where: { managerId } }),
  ])
  if (spots + dining + stays > 0) return "kept"
  await prisma.session.deleteMany({ where: { userId: managerId } })
  try {
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { userId: managerId } }),
      prisma.user.delete({ where: { id: managerId } }),
    ])
    return "deleted"
  } catch (err) {
    console.error("[manager-accounts] delete failed, deactivating instead:", err)
    await prisma.user.update({ where: { id: managerId }, data: { status: "INACTIVE", password: null } })
    return "deactivated"
  }
}
