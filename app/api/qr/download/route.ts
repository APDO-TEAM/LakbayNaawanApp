import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { generateQRBuffer, type QRType } from "@/lib/services/qr-code.service"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) {
    return new NextResponse("Unauthorized", { status: 401 })
  }

  const { searchParams } = req.nextUrl
  const spotId = searchParams.get("spotId")
  const type = searchParams.get("type") as QRType | null

  if (!spotId || !type || !["visitor-log", "feedback"].includes(type)) {
    return new NextResponse("Invalid parameters", { status: 400 })
  }

  // Verify access: admin can download any, manager only their spot
  const role = session.user.role
  if (role !== "ADMIN") {
    const spot = await prisma.touristSpot.findFirst({
      where: { id: spotId, managerId: session.user.id },
      select: { id: true },
    })
    if (!spot) {
      return new NextResponse("Forbidden", { status: 403 })
    }
  }

  const spot = await prisma.touristSpot.findUnique({
    where: { id: spotId },
    select: { name: true, slug: true },
  })

  // Generate QR using slug (cleaner URL in the code)
  const slugOrId = spot?.slug ?? spotId
  const buffer = await generateQRBuffer(slugOrId, type)
  const filename = `lakbay-naawan-${type}-${spot?.slug ?? spotId}.png`

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  })
}
