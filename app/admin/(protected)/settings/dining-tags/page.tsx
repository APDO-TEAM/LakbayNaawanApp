import type { Metadata } from "next"
import { getDiningTags } from "@/lib/services/dining-tags.service"
type DiningTagWithCount = Awaited<ReturnType<typeof getDiningTags>>[number]
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { createDiningTagAction, updateDiningTagAction } from "./actions"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Dining Tags" }

export default async function DiningTagsPage() {
  const tags = await getDiningTags(true)

  async function handleSave(id: string | null, data: Record<string, unknown>) {
    "use server"
    if (id) return updateDiningTagAction(id, data)
    return createDiningTagAction(data)
  }

  return (
    <div>
      <PageHeader
        title="Dining Tags"
        description="Manage food-type and dietary categories (Filipino Cuisine, Seafood, Vegan-Friendly, Halal, etc.) that dining places can be tagged with."
      />
      <TaxonomyTable
        title="Dining Tags"
        items={tags.map((t: DiningTagWithCount) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          icon: t.icon,
          isActive: t.isActive,
          _count: { dining: t._count.dining },
        }))}
        onSave={handleSave}
        countKey="dining"
        countLabel="Dining Places"
      />
    </div>
  )
}
