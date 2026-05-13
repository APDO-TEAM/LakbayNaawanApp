"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { markAllRead } from "@/lib/services/notifications.service"

export async function markNotificationReadAction(id: string) {
  await prisma.notification.update({ where: { id }, data: { isRead: true } })
  revalidatePath("/admin/notifications")
  revalidatePath("/manager/notifications")
}

export async function markAllReadAction(userId: string) {
  await markAllRead(userId)
  revalidatePath("/admin/notifications")
  revalidatePath("/manager/notifications")
}
