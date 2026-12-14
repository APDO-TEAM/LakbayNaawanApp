import type { Metadata } from "next"
import Link from "next/link"
import { Store } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot, getManagerEstablishments } from "@/lib/auth/ownership"
import { getOfferingsForSpot } from "@/lib/services/activity-offerings.service"
import { ThingsToDoManager } from "@/components/features/manager/activities/things-to-do-manager"
import { toRow } from "@/components/features/things-to-do/to-row"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Things to Do Management" }

export default async function ManagerActivitiesPage({ searchParams }: { searchParams: Promise<{ spotId?: string; highlight?: string }> }) {
  await requireManager()
  const { spotId, highlight } = await searchParams
  const [spot, establishments] = await Promise.all([getManagerSpot(spotId), getManagerEstablishments()])
  const spots = establishments.filter((e) => e.type === "SPOT")

  if (!spot) {
    return (
      <div>
        <PageHeader title="Things to Do Management" />
        <EmptyState icon={Store} title="No tourist spot assigned" description="Things to Do are offered by tourist spots. Contact the Tourism Office if your spot is missing." className="mt-8" />
      </div>
    )
  }

  const offerings = await getOfferingsForSpot(spot.id)

  return (
    <div>
      <PageHeader title="Things to Do Management" description={`Manage activities offered at ${spot.name}. New and edited activities show on the website once the Tourism Office approves them.`} />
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
      <ThingsToDoManager
        spotId={spot.id}
        spotName={spot.name}
        highlight={highlight}
        rows={offerings.map((o) => toRow(o, spot.name))}
      />
    </div>
  )
}
