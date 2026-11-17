import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth/auth"
import { getTouristSession } from "@/lib/auth/tourist-auth"
import { prisma } from "@/lib/db/prisma"
import { linkForPanel } from "@/lib/utils/notification-links"

// Opening a notification: mark it read, then go to its record (#136). Done here rather than with a
// server action on click, which could cancel the navigation to the record.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // The staff portal and the Tourist Account have separate sessions (#193): open the notification
  // with the session it belongs to, so one never lands in the other's pages.
  const [staff, tourist] = await Promise.all([auth(), getTouristSession()])
  const { id } = await params
  const owners = [staff?.user?.id, tourist?.user?.id].filter((x): x is string => !!x)
  if (!owners.length) return NextResponse.redirect(new URL("/admin/login", req.url))

  // Ownership: only the recipient can open (and mark) it
  const notification = await prisma.notification.findFirst({ where: { id, userId: { in: owners } }, select: { link: true, isRead: true, userId: true } })
  if (notification && !notification.isRead) await prisma.notification.update({ where: { id }, data: { isRead: true } })

  const forTourist = notification ? notification.userId === tourist?.user?.id : !staff?.user
  if (forTourist) {
    // Tourist Account notifications link to tourist pages as they are (#177)
    const home = "/account/notifications"
    const target = notification?.link ?? home
    return NextResponse.redirect(new URL(target.startsWith("/") ? target : home, req.url))
  }
  const panel = staff!.user.role === "ADMIN" ? "admin" : "manager"
  const home = `/${panel}/notifications`
  const target = notification?.link ? linkForPanel(notification.link, panel) : home
  // Only same-site paths
  return NextResponse.redirect(new URL(target.startsWith("/") ? target : home, req.url))
}
