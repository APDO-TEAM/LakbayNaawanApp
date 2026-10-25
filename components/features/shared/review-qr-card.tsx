import { Download, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { generateReviewQRDataURL } from "@/lib/services/qr-code.service"
import { REVIEW_KIND_LABELS, resolveReviewPlaceForMember, type ReviewMember } from "@/lib/services/review-place.service"
import { ReviewQRPrintButton } from "@/components/features/shared/review-qr-print-button"

const SERVICE_STYLE = { SPOT: "bg-emerald-50 text-emerald-800 border-emerald-200", ACCOMMODATION: "bg-blue-50 text-blue-700 border-blue-200", DINING: "bg-orange-50 text-orange-700 border-orange-200" } as const

/**
 * Server component: the one persistent Review QR of the physical place this
 * establishment belongs to, with its Available Services, Download and a fixed
 * print template (Revision Report v3 §9.1, §9.5).
 */
export async function ReviewQRCard({ member }: { member: ReviewMember }) {
  const { place } = await resolveReviewPlaceForMember(member)
  if (!place) return null
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  const reviewUrl = `${base}${place.qrPath}`
  const dataUrl = await generateReviewQRDataURL(reviewUrl)
  const param = "spotId" in member ? `spotId=${member.spotId}` : "accommodationId" in member ? `accommodationId=${member.accommodationId}` : `diningId=${member.diningId}`
  const services = place.services.map((s) => (place.services.filter((x) => x.kind === s.kind).length > 1 ? `${REVIEW_KIND_LABELS[s.kind]} — ${s.name}` : REVIEW_KIND_LABELS[s.kind]))
  return (
    <section aria-label="Review QR Code" className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold text-stone-900 mb-1"><QrCode className="h-4 w-4 text-stone-500" />Review QR Code</h2>
      <p className="text-xs text-stone-500 mb-4">
        One QR for {place.name}. Visitors scan it and choose which service to review — it stays the same when services are added later.
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL, no optimization needed */}
        <img src={dataUrl} alt={`Review QR code for ${place.name}`} width={160} height={160} className="rounded-xl border border-stone-100" />
        <div className="space-y-3 text-center sm:text-left">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-400 mb-1.5">Available Services</p>
            <ul aria-label="Available services" className="flex flex-wrap justify-center sm:justify-start gap-1.5">
              {place.services.map((s, i) => (
                <li key={`${s.kind}:${s.target}`} className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${SERVICE_STYLE[s.kind]}`}>{services[i]}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap justify-center sm:justify-start gap-2">
            <ReviewQRPrintButton dataUrl={dataUrl} name={place.name} location={place.location} services={services} />
            <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" asChild>
              <a href={`/api/qr/review?${param}`} download><Download className="mr-1.5 h-4 w-4" />Download QR (PNG)</a>
            </Button>
          </div>
          <p className="text-[11px] text-stone-400 break-all">{reviewUrl}</p>
        </div>
      </div>
    </section>
  )
}
