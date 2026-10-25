import { ReviewQRCard } from "@/components/features/shared/review-qr-card"

/** The Review QR of the place this dining establishment belongs to (one per physical establishment). */
export function DiningReviewQRCard({ diningId }: { diningId: string}) {
  return <ReviewQRCard member={{ diningId }} />
}
