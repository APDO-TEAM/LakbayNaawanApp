import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { resolveReviewPlace } from "@/lib/services/review-place.service"
import { ReviewPlacePage } from "@/components/features/reviews/review-place-page"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const place = await resolveReviewPlace({ spotSlug: slug })
  return {
    title: place ? `Leave a Review — ${place.name}` : "Leave a Review",
    description: "Rate your experience and help improve Naawan tourism.",
  }
}

/** A tourist spot's Review QR; also offers the accommodation and dining at the same place (Revision Report v3 §9.1). */
export default async function ReviewPage({ params }: PageProps) {
  const { slug } = await params
  const place = await resolveReviewPlace({ spotSlug: slug })
  if (!place) notFound()
  return <ReviewPlacePage place={place} />
}
