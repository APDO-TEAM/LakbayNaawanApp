import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/db/prisma"
import { resolveCheckInPlace } from "@/lib/services/visitor-logs.service"

interface PageProps {
  params: Promise<{ token: string }>
}

/**
 * #325: an accommodation has one QR — check in, then rate and review. An older printed Review QR
 * opens the check-in of its place (the tourist spot it is part of, or the accommodation itself).
 */
export default async function AccommodationReviewPage({ params }: PageProps) {
  const { token } = await params
  if (token.length > 64) notFound()
  const stay = await prisma.accommodation.findUnique({ where: { reviewToken: token }, select: { slug: true } })
  const place = stay ? await resolveCheckInPlace(stay.slug) : null
  if (!place) notFound()
  redirect(`/visit/${place.slug}`)
}
