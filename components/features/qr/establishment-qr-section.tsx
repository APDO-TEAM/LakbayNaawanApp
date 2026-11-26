import { QrCode } from "lucide-react"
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
export async function EstablishmentQRSection({ member, title = "QR Codes", subtitle }: {
  member: ReviewMember
  /** The QR Codes page (#287) lists every establishment, each under its own name */
  title?: string
  subtitle?: string
}) {
  // #325: one QR per establishment. Tourist spots and stand-alone accommodations: the Check-In & Review
  // QR (check in, then rate and review). An accommodation that is part of a tourist spot uses the spot's.
  // Dining: only its Feedback QR (no check-in).
  const checkIn =
    "spotId" in member
      ? await prisma.touristSpot.findUnique({ where: { id: member.spotId }, select: { id: true, slug: true, name: true, status: true } }).then((s) => s && { ...s, accommodation: false, published: s.status === "PUBLISHED" })
      : "accommodationId" in member
        ? await prisma.accommodation.findUnique({ where: { id: member.accommodationId }, select: { id: true, slug: true, name: true, status: true, spotId: true } }).then((a) => a && !a.spotId ? { ...a, accommodation: true, published: a.status === "PUBLISHED" } : null)
        : null
  const partOf = "accommodationId" in member && !checkIn
    ? await prisma.accommodation.findUnique({ where: { id: member.accommodationId }, select: { spot: { select: { name: true } } } }).then((a) => a?.spot?.name ?? null)
    : null

  return (
    <section aria-label={title} id={title === "QR Codes" ? "qr-codes" : undefined} className="scroll-mt-24 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900"><QrCode className="h-5 w-5 text-stone-500" />{title}</h2>
        <p className="text-sm text-stone-500">{subtitle ?? "Generated automatically for this establishment. View, download, copy the link, and print."}</p>
      </div>
      <div className="grid max-w-2xl grid-cols-1 gap-4">
        {checkIn ? (checkIn.published ? (
          <QRCodeCard
            spotId={checkIn.id}
            spotSlug={checkIn.slug}
            spotName={checkIn.name}
            accommodation={checkIn.accommodation}
            type="visitor-log"
            title="Check-In & Review QR"
            description="One QR at the entrance or front desk. Visitors scan it to check in, then may rate and review."
            color="#059669"
            accentBg="bg-emerald-50"
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-sm text-stone-500">
            The Check-In &amp; Review QR becomes available once this listing is published.
          </p>
        )) : partOf ? (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-sm text-stone-500">
            Guests check in and review with the Check-In &amp; Review QR of <strong className="text-stone-700">{partOf}</strong>.
          </p>
        ) : "diningId" in member ? (
          <ReviewQRCard member={member} />
        ) : null}
      </div>
    </section>
  )
}
