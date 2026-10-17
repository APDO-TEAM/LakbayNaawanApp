import { getDiningReviewUrl } from "@/lib/services/qr-code.service"
import { ReviewQRCard } from "@/components/features/shared/review-qr-card"

export function DiningReviewQRCard({ diningId, reviewToken, name }: { diningId: string; reviewToken: string; name: string }) {
  return <ReviewQRCard reviewUrl={getDiningReviewUrl(reviewToken)} downloadHref={`/api/qr/dining?diningId=${diningId}`} name={name} />
}
