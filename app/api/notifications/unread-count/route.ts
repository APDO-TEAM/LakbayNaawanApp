import { NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { countNewApplications } from "@/lib/services/establishment-applications.service"

export async function GET() {
  const session = await auth()
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 })

  const [count, newApplications] = await Promise.all([
    getUnreadCount(session.user.id),
    session.user.role === "ADMIN" ? countNewApplications() : Promise.resolve(0),
  ])
  return NextResponse.json({ count, newApplications })
}
