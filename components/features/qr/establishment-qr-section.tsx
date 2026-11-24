import { QrCode } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { QRCodeCard } from "@/components/features/qr/qr-code-card"
import { ReviewQRCard } from "@/components/features/shared/review-qr-card"
import type { ReviewMember } from "@/lib/services/review-place.service"

/**
 * An establishment's QR codes inside its own details/management page
 * (Revision Report v4 §7 — no separate QR Codes module). They exist automatically
 * once it's approved: a Visitor Check-In QR for a tourist spot or a stand-alone
 * accommodation (never dining), and the one Review QR of the physical place.
 */
export async function EstablishmentQRSection({ member, title = "QR Codes", subtitle, sharesReviewQrWith }: {
  member: ReviewMember
  /** #300: another establishment above already shows this place's one Review QR */
  sharesReviewQrWith?: string
  /** The QR Codes page (#287) lists every establishment, each under its own name */
  title?: string
  subtitle?: string
}) {
  const checkIn =
    "spotId" in member
      ? await prisma.touristSpot.findUnique({ where: { id: member.spotId }, select: { id: true, slug: true, name: true, status: true } }).then((s) => s && { ...s, accommodation: false, published: s.status === "PUBLISHED" })
      : "accommodationId" in member
        // An accommodation that is part of a tourist spot checks in on the spot's QR
        ? await prisma.accommodation.findUnique({ where: { id: member.accommodationId }, select: { id: true, slug: true, name: true, status: true, spotId: true } }).then((a) => a && !a.spotId ? { ...a, accommodation: true, published: a.status === "PUBLISHED" } : null)
        : null

  return (
    <section aria-label={title} id={title === "QR Codes" ? "qr-codes" : undefined} className="scroll-mt-24 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900"><QrCode className="h-5 w-5 text-stone-500" />{title}</h2>
        <p className="text-sm text-stone-500">{subtitle ?? "Generated automatically for this establishment. View, download, copy the link, and print."}</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {checkIn && (checkIn.published ? (
          <QRCodeCard
            spotId={checkIn.id}
            spotSlug={checkIn.slug}
            spotName={checkIn.name}
            accommodation={checkIn.accommodation}
            type="visitor-log"
            title="Visitor Check-In QR"
            description="Place at the entrance or front desk. Visitors scan it to check in."
            color="#059669"
            accentBg="bg-emerald-50"
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-sm text-stone-500">
            The Visitor Check-In QR becomes available once this listing is published.
          </p>
        ))}
        {"diningId" in member && (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-sm text-stone-500">
            Dining establishments have no Visitor Check-In QR; visitors check in at tourist spots and accommodations.
          </p>
        )}
        {sharesReviewQrWith ? (
          <p className="rounded-2xl border border-dashed border-stone-200 bg-white p-5 text-sm text-stone-500">
            Uses the same Review QR Code as <strong className="text-stone-700">{sharesReviewQrWith}</strong> above. Visitors scan it and choose this service.
          </p>
        ) : (
          <ReviewQRCard member={member} />
        )}
      </div>
    </section>
  )
}
