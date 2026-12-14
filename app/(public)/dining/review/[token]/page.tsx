import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { resolveReviewPlace } from "@/lib/services/review-place.service"
import { ReviewPlacePage } from "@/components/features/reviews/review-place-page"

export const metadata: Metadata = {
  title: "Review Your Visit",
  robots: { index: false, follow: false },
}

interface PageProps {
  params: Promise<{ token: string }>
}

/** Opened by scanning a dining place's Review QR; covers every service at the same place (Revision Report v3 §9.1). */
export default async function DiningReviewPage({ params }: PageProps) {
  const { token } = await params
  if (token.length > 64) notFound()
  const place = await resolveReviewPlace({ diningToken: token })
  if (!place) notFound()
  return <ReviewPlacePage place={place} />
}
