import Image from "@/components/shared/safe-image"
import Link from "next/link"
import { MapPin, QrCode } from "lucide-react"
import { ReviewSession } from "@/components/features/reviews/review-session"
import { REVIEW_KIND_LABELS, type ReviewPlace } from "@/lib/services/review-place.service"

/** The page behind every Review QR — the same for a spot, an accommodation or a dining place (Revision Report v3 §9). */
export function ReviewPlacePage({ place }: { place: ReviewPlace }) {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="relative h-44 sm:h-56 overflow-hidden bg-emerald-900">
        {place.coverImage && <Image src={place.coverImage} alt={place.name} fill className="object-cover" priority sizes="100vw" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-xl px-4 pb-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-300"><QrCode className="h-3.5 w-3.5" />Naawan Tourism · Feedback</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">{place.name}</h1>
          <p className="flex items-center gap-1 text-sm text-white/85"><MapPin className="h-3.5 w-3.5" />{place.location}</p>
        </div>
      </div>
      <div className="mx-auto max-w-xl px-4 py-6">
        <div className="rounded-2xl border border-stone-100 bg-white p-4 sm:p-6 shadow-sm">
          <ReviewSession placeName={place.name} services={place.services} sessionKey={place.qrPath} />
        </div>
        <p className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-center text-xs text-stone-400">
          {place.services.map((s) => (
            <Link key={s.href} href={s.href} className="hover:underline">View {REVIEW_KIND_LABELS[s.kind]} page{s.name !== place.name ? ` — ${s.name}` : ""}</Link>
          ))}
        </p>
      </div>
    </div>
  )
}
