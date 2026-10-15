import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { generateDiningReviewQRBuffer } from "@/lib/services/qr-code.service"

/** Printable review QR for one dining establishment — admin, or that establishment's manager. */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 })

  const diningId = req.nextUrl.searchParams.get("diningId")
  if (!diningId) return new NextResponse("Invalid parameters", { status: 400 })

  const dining = await prisma.diningEstablishment.findUnique({
    where: { id: diningId },
    select: { slug: true, reviewToken: true, managerId: true },
  })
  if (!dining) return new NextResponse("Not found", { status: 404 })
  if (session.user.role !== "ADMIN" && dining.managerId !== session.user.id) {
    return new NextResponse("Forbidden", { status: 403 })
  }

  const buffer = await generateDiningReviewQRBuffer(dining.reviewToken)
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="lakbay-naawan-dining-review-${dining.slug}.png"`,
    },
  })
}
