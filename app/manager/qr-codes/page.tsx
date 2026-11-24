import type { Metadata } from "next"
import { QrCode } from "lucide-react"
import { getManagerEstablishments, type ManagedEstablishmentType } from "@/lib/auth/ownership"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"
import { resolveReviewPlaceForMember, type ReviewMember } from "@/lib/services/review-place.service"

export const metadata: Metadata = {
  title: "QR Codes",
  description: "View, download and print the Visitor Check-In and Review QR codes of your establishments.",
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
  // #300: one Review QR per physical place — a second establishment of the same place points to the first
  const places = await Promise.all(establishments.map((e) => resolveReviewPlaceForMember(member(e.type, e.id)).then((r) => r.place?.qrPath ?? null)))
  const firstWith = new Map<string, string>()
  const sharesWith = establishments.map((e, i) => {
    const key = places[i]
    if (!key) return undefined
    if (firstWith.has(key)) return firstWith.get(key)
    firstWith.set(key, e.name)
    return undefined
  })
  return (
    <div className="space-y-8">
      <PageHeader title="QR Codes" description="Your establishments' Visitor Check-In and Review QR codes. View, download, copy the link, and print." />
      {establishments.length === 0 ? (
        <EmptyState icon={QrCode} title="No establishments yet" description="QR codes appear here once an establishment is assigned to you." />
      ) : (
        establishments.map((e, i) => (
          <EstablishmentQRSection key={`${e.type}-${e.id}`} member={member(e.type, e.id)} title={e.name} subtitle={TYPE_LABEL[e.type]} sharesReviewQrWith={sharesWith[i]} />
        ))
      )}
    </div>
  )
}
