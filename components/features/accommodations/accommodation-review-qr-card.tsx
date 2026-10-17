import { getAccommodationReviewUrl } from "@/lib/services/qr-code.service"
import { ReviewQRCard } from "@/components/features/shared/review-qr-card"

export function AccommodationReviewQRCard({ accommodationId, reviewToken, name }: { accommodationId: string; reviewToken: string; name: string }) {
  return <ReviewQRCard reviewUrl={getAccommodationReviewUrl(reviewToken)} downloadHref={`/api/qr/accommodation?accommodationId=${accommodationId}`} name={name} />
}
