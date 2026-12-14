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
  const accommodationId = searchParams.get("accommodationId")
  const type = searchParams.get("type") as QRType | null

  // Accommodations only have a Visitor Check-In QR here (Revision Report v3 §10.1)
  if ((!spotId && !accommodationId) || !type || !["visitor-log", "feedback"].includes(type) || (accommodationId && type !== "visitor-log")) {
    return new NextResponse("Invalid parameters", { status: 400 })
  }

  // Verify access: admin can download any, manager only their own
  const role = session.user.role
  const owner = role === "ADMIN" ? {} : { managerId: session.user.id }
  const place = spotId
    ? await prisma.touristSpot.findFirst({ where: { id: spotId, ...owner }, select: { slug: true } })
    : await prisma.accommodation.findFirst({ where: { id: accommodationId!, ...owner }, select: { slug: true } })
  if (!place) {
    return new NextResponse(role === "ADMIN" ? "Not found" : "Forbidden", { status: role === "ADMIN" ? 404 : 403 })
  }

  // Generate QR using slug (cleaner URL in the code)
  const buffer = await generateQRBuffer(place.slug, type)
  const filename = `lakbay-naawan-${type}-${place.slug}.png`

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  })
}
