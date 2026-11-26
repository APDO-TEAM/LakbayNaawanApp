import type { Metadata } from "next"
import { QrCode } from "lucide-react"
import { getManagerEstablishments, type ManagedEstablishmentType } from "@/lib/auth/ownership"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"
import type { ReviewMember } from "@/lib/services/review-place.service"

export const metadata: Metadata = {
  title: "QR Codes",
  description: "View, download and print the QR code of each of your establishments.",
}

const TYPE_LABEL: Record<ManagedEstablishmentType, string> = { SPOT: "Tourist Spot", ACCOMMODATION: "Accommodation", DINING: "Dining" }
const member = (type: ManagedEstablishmentType, id: string): ReviewMember =>
  type === "SPOT" ? { spotId: id } : type === "ACCOMMODATION" ? { accommodationId: id } : { diningId: id }

/**
 * QR Codes (#287): every establishment the manager handles, each with its Visitor Check-In QR
 * (tourist spots and stand-alone accommodations) and its Review QR, to view, download and print.
 * The same cards also stay in each establishment's own page.
 */
export default async function ManagerQRCodesPage() {
  const establishments = await getManagerEstablishments()
  return (
    <div className="space-y-8">
      <PageHeader title="QR Codes" description="One QR per establishment: Check-In & Review for tourist spots and accommodations, Feedback for dining. View, download, copy the link, and print." />
      {establishments.length === 0 ? (
        <EmptyState icon={QrCode} title="No establishments yet" description="QR codes appear here once an establishment is assigned to you." />
      ) : (
        establishments.map((e) => (
          <EstablishmentQRSection key={`${e.type}-${e.id}`} member={member(e.type, e.id)} title={e.name} subtitle={TYPE_LABEL[e.type]} />
        ))
      )}
    </div>
  )
}
