import { ReviewQRCard } from "@/components/features/shared/review-qr-card"

/** The Review QR of the place this accommodation belongs to (one per physical establishment). */
export function AccommodationReviewQRCard({ accommodationId }: { accommodationId: string}) {
  return <ReviewQRCard member={{ accommodationId }} />
}
