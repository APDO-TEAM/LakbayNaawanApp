import type { Metadata } from "next"
import { QrCode } from "lucide-react"
import { getManagerEstablishments, type ManagedEstablishmentType } from "@/lib/auth/ownership"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"
import { prisma } from "@/lib/db/prisma"
import type { ReviewMember } from "@/lib/services/review-place.service"

export const metadata: Metadata = {
  title: "QR Codes",
  description: "View, download and print the QR code of each of your establishments.",
}

const member = (type: ManagedEstablishmentType, id: string): ReviewMember =>
  type === "SPOT" ? { spotId: id } : type === "ACCOMMODATION" ? { accommodationId: id } : { diningId: id }

/**
 * QR Codes (#287): every establishment the manager handles, each with its Visitor Check-In QR
 * (tourist spots and stand-alone accommodations) and its Review QR, to view, download and print.
 * The same cards also stay in each establishment's own page.
 */
export default async function ManagerQRCodesPage() {
  const all = await getManagerEstablishments()
  // #383: an accommodation that is part of one of these tourist spots shares its one QR — one card for both
  const spotIds = new Set(all.filter((e) => e.type === "SPOT").map((e) => e.id))
  const stays = await prisma.accommodation.findMany({ where: { id: { in: all.filter((e) => e.type === "ACCOMMODATION").map((e) => e.id) } }, select: { id: true, spotId: true } })
  const inSpot = new Set(stays.filter((a) => a.spotId && spotIds.has(a.spotId)).map((a) => a.id))
  const establishments = all.filter((e) => !(e.type === "ACCOMMODATION" && inSpot.has(e.id)))
  return (
    <div className="space-y-6">
      <PageHeader title="QR Codes" description="One QR per establishment: Check-In & Review for tourist spots and accommodations, Feedback for dining. View, download, copy the link, and print." />
      {establishments.length === 0 ? (
        <EmptyState icon={QrCode} title="No establishments yet" description="QR codes appear here once an establishment is assigned to you." />
      ) : (
        establishments.map((e) => (
          <EstablishmentQRSection key={`${e.type}-${e.id}`} member={member(e.type, e.id)} title={e.name} />
        ))
      )}
    </div>
  )
}
