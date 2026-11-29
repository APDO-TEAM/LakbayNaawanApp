import { generateReviewQRDataURL } from "@/lib/services/qr-code.service"
import { REVIEW_KIND_LABELS, resolveReviewPlaceForMember, type ReviewMember } from "@/lib/services/review-place.service"
import { ReviewQRView } from "@/components/features/shared/review-qr-view"

/**
 * Server component: the one persistent Review QR of the physical place this establishment belongs to
 * (Revision Report v3 §9.1, §9.5), shown like the Visitor Check-In QR (#300).
 */
export async function ReviewQRCard({ member, embedded = false }: { member: ReviewMember; embedded?: boolean }) {
  const { place } = await resolveReviewPlaceForMember(member)
  if (!place) return null
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  const reviewUrl = `${base}${place.qrPath}`
  const dataUrl = await generateReviewQRDataURL(reviewUrl)
  const param = "spotId" in member ? `spotId=${member.spotId}` : "accommodationId" in member ? `accommodationId=${member.accommodationId}` : `diningId=${member.diningId}`
  const services = place.services.map((s) => ({
    kind: s.kind,
    label: place.services.filter((x) => x.kind === s.kind).length > 1 ? `${REVIEW_KIND_LABELS[s.kind]} — ${s.name}` : REVIEW_KIND_LABELS[s.kind],
  }))
  return <ReviewQRView dataUrl={dataUrl} reviewUrl={reviewUrl} downloadHref={`/api/qr/review?${param}`} name={place.name} location={place.location} services={services} embedded={embedded} />
}
