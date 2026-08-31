import { NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { getUnreadCount } from "@/lib/services/notifications.service"

export async function GET() {
  const session = await auth()
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 })

  const count = await getUnreadCount(session.user.id)
  return NextResponse.json({ count })
}
