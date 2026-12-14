import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth/auth"
import { listNotifications } from "@/lib/services/notifications.service"

// The bell's dropdown (#282): the signed-in staff member's recent notifications, all or unread only
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id || session.user.role === "TOURIST") return new NextResponse("Unauthorized", { status: 401 })
  const sp = req.nextUrl.searchParams
  const limit = Math.min(Number(sp.get("limit")) || 8, 20)
  const data = await listNotifications(session.user.id, { unread: sp.get("filter") === "unread", pageSize: limit })
  return NextResponse.json({ items: data.items, counts: data.counts }, { headers: { "Cache-Control": "no-store" } })
}
