import type { Metadata } from "next"
import Link from "next/link"
import { Store } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot, getManagerEstablishments } from "@/lib/auth/ownership"
import { prisma } from "@/lib/db/prisma"
import { getOfferingsForSpot } from "@/lib/services/activity-offerings.service"
import { OfferingsManager } from "@/components/features/manager/activities/offerings-manager"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Things to Do Offered" }

export default async function ManagerActivitiesPage({ searchParams }: { searchParams: Promise<{ spotId?: string }> }) {
  await requireManager()
  const { spotId } = await searchParams
  const [spot, establishments] = await Promise.all([getManagerSpot(spotId), getManagerEstablishments()])
  const spots = establishments.filter((e) => e.type === "SPOT")

  if (!spot) {
    return (
      <div>
        <PageHeader title="Things to Do Offered" />
        <EmptyState icon={Store} title="No tourist spot assigned" description="Things to Do are offered by tourist spots. Contact the Tourism Office if your spot is missing." className="mt-8" />
      </div>
    )
  }

  const [offerings, official] = await Promise.all([
    getOfferingsForSpot(spot.id),
    prisma.activity.findMany({ where: { isActive: true }, select: { id: true, name: true, icon: true, description: true }, orderBy: { name: "asc" } }),
  ])

  return (
    <div>
      <PageHeader title="Things to Do Offered" description={`What visitors can do at ${spot.name}. Pick from the Tourism Office's official categories.`} />
      {spots.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {spots.map((s) => (
            <Link key={s.id} href={`/manager/activities?spotId=${s.id}`}
              className={cn("rounded-full border px-3 py-1 text-sm", s.id === spot.id ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-200 text-stone-600")}>
              {s.name}
            </Link>
          ))}
        </div>
      )}
      <OfferingsManager
        spotId={spot.id}
        spotName={spot.name}
        official={official}
        offerings={offerings.map((o) => ({
          id: o.id,
          photoUrls: o.photoUrls.length ? o.photoUrls : o.photoUrl ? [o.photoUrl] : [],
          description: o.description,
          whatToExpect: o.whatToExpect,
          suitableFor: o.suitableFor,
          bestTimeToVisit: o.bestTimeToVisit,
          whatToBring: o.whatToBring,
          accessInfo: o.accessInfo,
          safetyReminders: o.safetyReminders,
          isActive: o.isActive,
          activity: { id: o.activity.id, name: o.activity.name, icon: o.activity.icon, description: null, coverImage: o.activity.coverImage },
        }))}
      />
    </div>
  )
}
