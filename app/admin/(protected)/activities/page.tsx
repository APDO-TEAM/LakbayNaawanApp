import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getThingsToDoForReview } from "@/lib/services/activity-offerings.service"
import { ActivityReview } from "@/components/features/admin/activities/activity-review"
import { toRow } from "@/components/features/things-to-do/to-row"

export const metadata: Metadata = { title: "Things to Do – Activity Review", description: "Review and approve activities suitable for the Naawan Tourism website." }

export default async function AdminActivitiesPage({ searchParams }: { searchParams: Promise<{ highlight?: string }> }) {
  const { highlight } = await searchParams
  const offerings = await getThingsToDoForReview()
  return (
    <div>
      <PageHeader title="Things to Do – Activity Review" description="Review and approve activities suitable for the Naawan Tourism website." />
      <ActivityReview highlight={highlight} rows={offerings.map((o) => toRow(o, o.spot.name))} />
    </div>
  )
}
