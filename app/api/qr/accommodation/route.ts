import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { generateReviewQRBuffer, getAccommodationReviewUrl } from "@/lib/services/qr-code.service"

/** Printable review QR for one accommodation — admin, or that accommodation's manager. */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 })
  const accommodationId = req.nextUrl.searchParams.get("accommodationId")
  if (!accommodationId) return new NextResponse("Invalid parameters", { status: 400 })

  const acc = await prisma.accommodation.findUnique({ where: { id: accommodationId }, select: { slug: true, reviewToken: true, managerId: true } })
  if (!acc) return new NextResponse("Not found", { status: 404 })
  if (session.user.role !== "ADMIN" && acc.managerId !== session.user.id) return new NextResponse("Forbidden", { status: 403 })

  const buffer = await generateReviewQRBuffer(getAccommodationReviewUrl(acc.reviewToken))
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="lakbay-naawan-accommodation-review-${acc.slug}.png"` },
  })
}
