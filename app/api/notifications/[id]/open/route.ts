import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { linkForPanel } from "@/lib/utils/notification-links"

// Opening a notification: mark it read, then go to its record (#136). Done here rather than with a
// server action on click, which could cancel the navigation to the record.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Only staff have notifications (#241: no Tourist Accounts)
  const staff = await auth()
  const { id } = await params
  if (!staff?.user?.id || staff.user.role === "TOURIST") return NextResponse.redirect(new URL("/admin/login", req.url))
  const owners = [staff.user.id]

  // Ownership: only the recipient can open (and mark) it
  const notification = await prisma.notification.findFirst({ where: { id, userId: { in: owners } }, select: { link: true, isRead: true, userId: true } })
  if (notification && !notification.isRead) await prisma.notification.update({ where: { id }, data: { isRead: true } })

  const panel = staff!.user.role === "ADMIN" ? "admin" : "manager"
  const home = `/${panel}/notifications`
  const target = notification?.link ? linkForPanel(notification.link, panel) : home
  // Only same-site paths
  return NextResponse.redirect(new URL(target.startsWith("/") ? target : home, req.url))
}
