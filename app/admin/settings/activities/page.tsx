import type { Metadata } from "next"
import { getActivities } from "@/lib/services/activities.service"
import type { Prisma } from "@prisma/client"

type ActivityWithCount = Prisma.ActivityGetPayload<{ include: { _count: { select: { spots: true } } } }>
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { createActivityAction, updateActivityAction } from "./actions"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Activities" }

export default async function ActivitiesPage() {
  const activities = await getActivities(true)

  async function handleSave(id: string | null, data: Record<string, unknown>) {
    "use server"
    if (id) return updateActivityAction(id, data)
    return createActivityAction(data)
  }

  return (
    <div>
      <PageHeader title="Activities" description="Manage available activities for tourist spots." />
      <TaxonomyTable
        title="Activities"
        items={activities.map((a: ActivityWithCount) => ({
          id: a.id,
          name: a.name,
          slug: a.slug,
          icon: a.icon,
          isActive: a.isActive,
          _count: a._count,
        }))}
        onSave={handleSave}
      />
    </div>
  )
}
