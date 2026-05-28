import { prisma } from "@/lib/db/prisma"
import type { NotificationType } from "@prisma/client"

export async function createNotification(data: {
  userId: string
  title: string
  message: string
  type?: NotificationType
  link?: string
}) {
  return prisma.notification.create({
    data: {
      userId: data.userId,
      title: data.title,
      message: data.message,
      type: data.type ?? "INFO",
      link: data.link,
    },
  })
}

async function getAdminUserIds(): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  })
  return admins.map((a) => a.id)
}

export async function notifyAdminsAndManager(
  managerId: string | null | undefined,
  data: {
    title: string
    message: string
    type?: NotificationType
    link?: string
  }
) {
  const adminIds = await getAdminUserIds()
  const recipientIds = new Set(adminIds)
  if (managerId) recipientIds.add(managerId)

  await Promise.all(
    Array.from(recipientIds).map((userId) =>
      createNotification({ userId, ...data })
    )
  )
}

export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, isRead: false },
  })
}

export async function getNotifications(userId: string, limit = 20) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  })
}

export async function markAllRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  })
}
