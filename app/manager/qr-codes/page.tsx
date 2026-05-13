import type { Metadata } from "next"
import { Store } from "lucide-react"
import { getManagerSpot } from "@/lib/auth/ownership"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { QRCodeCard } from "@/components/features/qr/qr-code-card"
import { QRInstructions } from "@/components/features/qr/qr-instructions"

export const metadata: Metadata = {
  title: "QR Codes",
  description: "Generate and download QR codes for your tourist spot.",
}

export default async function ManagerQRCodesPage() {
  const spot = await getManagerSpot()

  if (!spot) {
    return (
      <div>
        <PageHeader title="QR Codes" />
        <EmptyState
          icon={Store}
          title="No spot assigned"
          description="You need an assigned tourist spot to generate QR codes."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="QR Codes"
        description={`QR codes for ${spot.name}`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
        <QRCodeCard
          spotId={spot.id}
          spotName={spot.name}
          type="visitor-log"
          title="Visitor Log QR"
          description="Visitors scan this to submit their group information. Place at the entrance."
          color="#059669"
        />
        <QRCodeCard
          spotId={spot.id}
          spotName={spot.name}
          type="feedback"
          title="Feedback QR"
          description="Visitors scan this to leave a rating and comment. Place at the exit."
          color="#0284C7"
        />
      </div>

      <QRInstructions />
    </div>
  )
}
