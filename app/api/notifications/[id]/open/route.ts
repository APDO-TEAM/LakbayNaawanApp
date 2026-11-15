import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { linkForPanel } from "@/lib/utils/notification-links"

// Opening a notification: mark it read, then go to its record (#136). Done here rather than with a
// server action on click, which could cancel the navigation to the record.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) return NextResponse.redirect(new URL("/admin/login", req.url))
  const { id } = await params
  const panel = session.user.role === "ADMIN" ? "admin" : "manager"

  // Ownership: only the recipient can open (and mark) it
  const notification = await prisma.notification.findFirst({ where: { id, userId: session.user.id }, select: { link: true, isRead: true } })
  if (notification && !notification.isRead) await prisma.notification.update({ where: { id }, data: { isRead: true } })

  // Tourist Account notifications link to tourist pages as they are (#177)
  const home = session.user.role === "TOURIST" ? "/account/notifications" : `/${panel}/notifications`
  const target = notification?.link ? (session.user.role === "TOURIST" ? notification.link : linkForPanel(notification.link, panel)) : home
  // Only same-site paths
  return NextResponse.redirect(new URL(target.startsWith("/") ? target : home, req.url))
}
