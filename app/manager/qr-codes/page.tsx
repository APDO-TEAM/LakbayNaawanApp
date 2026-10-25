import type { Metadata } from "next"
import { Store } from "lucide-react"
import { getManagerSpot } from "@/lib/auth/ownership"
import { requireManager } from "@/lib/auth/require-manager"
import { prisma } from "@/lib/db/prisma"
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
  // Accommodations that aren't part of a tourist spot get their own Visitor Check-In QR;
  // dining-only places get none (Revision Report v3 §10.1).
  const session = await requireManager()
  const stays = session.user.role === "ADMIN" ? [] : await prisma.accommodation.findMany({
    where: { managerId: session.user.id, status: "PUBLISHED", spotId: null },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  })

  if (!spot && stays.length === 0) {
    return (
      <div>
        <PageHeader title="QR Codes" />
        <EmptyState
          icon={Store}
          title="No tourist spot or accommodation"
          description="Visitor Check-In QR codes are for tourist spots and accommodations."
        />
      </div>
    )
  }

  const stayCards = stays.map((a) => (
    <QRCodeCard
      key={a.id}
      spotId={a.id}
      spotSlug={a.slug}
      spotName={a.name}
      accommodation
      type="visitor-log"
      title={`Visitor Check-In QR — ${a.name}`}
      description="Place at the front desk. Guests scan to check in; it records Visit Type: Accommodation."
      color="#2563eb"
      accentBg="bg-blue-50"
    />
  ))

  if (!spot || spot.status !== "PUBLISHED") {
    return (
      <div>
        <PageHeader title="QR Codes" description={spot?.name} />
        {spot && (
          <EmptyState
            icon={Store}
            title="Spot not yet published"
            description="QR codes only work for published spots — visitors scanning one for a draft or archived spot would see a &quot;Destination Unavailable&quot; page. Ask an admin to publish this spot first."
          />
        )}
        {stayCards.length > 0 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-8">{stayCards}</div>}
        <QRInstructions />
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
        {stayCards}
      </div>

      <QRInstructions />
    </div>
  )
}
