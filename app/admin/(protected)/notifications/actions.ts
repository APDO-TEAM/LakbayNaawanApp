"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { markAllRead } from "@/lib/services/notifications.service"
import { requireAuth } from "@/lib/auth/require-auth"

// Marks a single notification as read — only if it belongs to the caller.
export async function markNotificationReadAction(id: string) {
  const session = await requireAuth()

  // Ownership: only update if this notification belongs to the authenticated user
  await prisma.notification.updateMany({
    where: { id, userId: session.user.id },
    data: { isRead: true },
  })

  revalidatePath("/admin/notifications")
  revalidatePath("/manager/notifications")
}

// Marks all of the caller's notifications as read — userId derived server-side, never from params.
export async function markAllReadAction() {
  const session = await requireAuth()
  await markAllRead(session.user.id)
  revalidatePath("/admin/notifications")
  revalidatePath("/manager/notifications")
}
