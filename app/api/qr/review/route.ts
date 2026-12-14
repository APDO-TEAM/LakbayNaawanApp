import { type NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth/auth"
import { generateReviewQRBuffer } from "@/lib/services/qr-code.service"
import { resolveReviewPlaceForMember, type ReviewMember } from "@/lib/services/review-place.service"

/**
 * The one Review QR of a physical place (Revision Report v3 §9.5), for admin or the
 * manager of any of its services: ?spotId= | ?accommodationId= | ?diningId=
 */
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return new NextResponse("Unauthorized", { status: 401 })
  const q = req.nextUrl.searchParams
  const id = (k: string) => q.get(k)?.slice(0, 64)
  const member: ReviewMember | null = id("spotId") ? { spotId: id("spotId")! } : id("accommodationId") ? { accommodationId: id("accommodationId")! } : id("diningId") ? { diningId: id("diningId")! } : null
  if (!member) return new NextResponse("Invalid parameters", { status: 400 })

  const { place, managerId } = await resolveReviewPlaceForMember(member)
  if (!place) return new NextResponse("Not found", { status: 404 })
  if (session.user.role !== "ADMIN" && managerId !== session.user.id) return new NextResponse("Forbidden", { status: 403 })

  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  const buffer = await generateReviewQRBuffer(`${base}${place.qrPath}`)
  const name = place.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="lakbay-naawan-review-qr-${name}.png"` },
  })
}
