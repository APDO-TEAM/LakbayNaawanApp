import type { Metadata } from "next"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Dining Tags" }

// System Configuration (#336–#338): name-only forms, Activate/Deactivate in the table, duplicate names refused
export default async function DiningTagsPage() {
  const rows = await getDiningTags(true)
  return (
    <div>
      <PageHeader title="Dining Tags" description="Food-type and dietary tags (Seafood, Vegan-Friendly, Halal…) for dining places." />
      <TaxonomyTable kind="diningTag" title="Dining Tags" singular="Dining Tag" countLabel="Dining Places"
        items={rows.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, count: c._count.dining }))} />
    </div>
  )
}
