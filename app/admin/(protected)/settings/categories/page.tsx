import type { Metadata } from "next"
import { getCategories } from "@/lib/services/categories.service"
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Tourist Spot Categories" }

// System Configuration (#336–#338): name-only forms, Activate/Deactivate in the table, duplicate names refused
export default async function CategoriesPage() {
  const rows = await getCategories(true)
  return (
    <div>
      <PageHeader title="Tourist Spot Categories" description="Tourist spot categories (Beach, Mountain, Heritage…)." />
      <TaxonomyTable kind="category" title="Tourist Spot Categories" singular="Category" countLabel="Tourist Spots"
        items={rows.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, count: c._count.spots }))} />
    </div>
  )
}
