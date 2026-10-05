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

interface ManagerQRCodesPageProps {
  searchParams: Promise<{ spotId?: string }>
}

export default async function ManagerQRCodesPage({ searchParams }: ManagerQRCodesPageProps) {
  const { spotId } = await searchParams
  const spot = await getManagerSpot(spotId)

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

  if (spot.status !== "PUBLISHED") {
    return (
      <div>
        <PageHeader title="QR Codes" description={spot.name} />
        <EmptyState
          icon={Store}
          title="Spot not yet published"
          description="QR codes only work for published spots — visitors scanning one for a draft or archived spot would see a &quot;Destination Unavailable&quot; page. Ask an admin to publish this spot first."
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
          spotSlug={spot.slug}
          spotName={spot.name}
          type="visitor-log"
          title="Visitor Log QR"
          description="Place at the entrance. Visitors scan to log their group and contribute to tourism data."
          color="#059669"
          accentBg="bg-emerald-50"
        />
        <QRCodeCard
          spotId={spot.id}
          spotSlug={spot.slug}
          spotName={spot.name}
          type="feedback"
          title="Feedback QR"
          description="Place at the exit. Visitors scan to rate their experience and leave a review."
          color="#0284C7"
          accentBg="bg-sky-50"
        />
      </div>

      <QRInstructions />
    </div>
  )
}
