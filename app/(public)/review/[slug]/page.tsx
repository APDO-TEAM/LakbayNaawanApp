import { notFound, redirect } from "next/navigation"
import { resolveCheckInPlace } from "@/lib/services/visitor-logs.service"

interface PageProps {
  params: Promise<{ slug: string }>
}

/**
 * #325: a tourist spot has one QR — check in, then rate and review. An older printed Review QR
 * (/review/<slug>) opens that check-in, so a review always follows a check-in.
 */
export default async function ReviewPage({ params }: PageProps) {
  const { slug } = await params
  if (slug.length > 120) notFound()
  const place = await resolveCheckInPlace(slug)
  if (!place) notFound()
  redirect(`/visit/${place.slug}`)
}
