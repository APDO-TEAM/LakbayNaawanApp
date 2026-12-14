import { BedDouble, MapPin, QrCode, UtensilsCrossed } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { QRCodeCard } from "@/components/features/qr/qr-code-card"
import { ReviewQRCard } from "@/components/features/shared/review-qr-card"
import type { ReviewMember } from "@/lib/services/review-place.service"

/**
 * An establishment's QR codes inside its own details/management page
 * (Revision Report v4 §7 — no separate QR Codes module). They exist automatically
 * once it is approved (#325): one Check-In & Review QR for a tourist spot or a stand-alone
 * accommodation, and a Feedback QR for dining.
 */
const TYPE_CHIP = { spot: { label: "Tourist Spot", icon: MapPin }, stay: { label: "Accommodation", icon: BedDouble }, dining: { label: "Dining", icon: UtensilsCrossed } } as const

export async function EstablishmentQRSection({ member, title = "QR Codes" }: {
  member: ReviewMember
  /** The QR Codes page (#287) lists every establishment, each under its own name */
  title?: string
  /** No longer shown: the type chips under the name replace it (#383) */
  subtitle?: string
}) {
  // #325: one QR per establishment. Tourist spots and stand-alone accommodations: the Check-In & Review
  // QR (check in, then rate and review). An accommodation that is part of a tourist spot uses the spot's
  // (#383: shown here as that one shared QR, not a separate notice). Dining: only its Feedback QR.
  const stay = "accommodationId" in member
    ? await prisma.accommodation.findUnique({ where: { id: member.accommodationId }, select: { id: true, slug: true, name: true, status: true, spotId: true } })
    : null
  const spotId = "spotId" in member ? member.spotId : stay?.spotId ?? null
  const spot = spotId ? await prisma.touristSpot.findUnique({ where: { id: spotId }, select: { id: true, slug: true, name: true, status: true, accommodations: { where: { status: "PUBLISHED" }, select: { id: true }, take: 1 } } }) : null
  const checkIn = spot
    ? { id: spot.id, slug: spot.slug, name: spot.name, accommodation: false, published: spot.status === "PUBLISHED" }
    : stay ? { id: stay.id, slug: stay.slug, name: stay.name, accommodation: true, published: stay.status === "PUBLISHED" } : null
  const types: (keyof typeof TYPE_CHIP)[] = "diningId" in member ? ["dining"] : spot ? (stay || spot.accommodations.length ? ["spot", "stay"] : ["spot"]) : ["stay"]
  const typeText = types.map((t) => TYPE_CHIP[t].label).join(" & ")

  return (
    <section aria-label={title} id={title === "QR Codes" ? "qr-codes" : undefined} className="scroll-mt-24 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      {/* #383: one card per establishment, its name and types on top, the QR centred below */}
      <header className="flex items-center gap-4 bg-[#E8F5EE]/70 px-5 py-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/80 text-[#115C35]"><QrCode className="h-6 w-6" /></span>
        <span aria-hidden className="h-10 w-px bg-emerald-200" />
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold text-stone-900">{title}</h2>
          <ul aria-label="Establishment types" className="mt-1 flex flex-wrap gap-2">
            {types.map((t) => { const C = TYPE_CHIP[t]; return <li key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-0.5 text-sm font-medium text-[#115C35]"><C.icon className="h-4 w-4" />{C.label}</li> })}
          </ul>
        </div>
      </header>
      <div className="p-4 sm:p-5">
        {checkIn ? (checkIn.published ? (
          <QRCodeCard
            embedded
            spotId={checkIn.id}
            spotSlug={checkIn.slug}
            spotName={checkIn.name}
            accommodation={checkIn.accommodation}
            type="visitor-log"
            title="Check-In & Review QR"
            description={`One QR for check-in and review (${typeText}). Visitors scan to check in, then may rate and review.`}
            color="#115C35"
            accentBg="bg-[#E8F5EE]"
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-center text-sm text-stone-500">
            The Check-In &amp; Review QR becomes available once this listing is published.
          </p>
        )) : "diningId" in member ? (
          <ReviewQRCard member={member} embedded />
        ) : null}
      </div>
    </section>
  )
}
