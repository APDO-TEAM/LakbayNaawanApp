import type { Metadata } from "next"
import { getCategories } from "@/lib/services/categories.service"
import type { CategoryListItem } from "@/lib/services/categories.service"
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { createCategoryAction, updateCategoryAction } from "./actions"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Categories" }

export default async function CategoriesPage() {
  const categories = await getCategories(true)

  async function handleSave(id: string | null, data: Record<string, unknown>) {
    "use server"
    if (id) return updateCategoryAction(id, data)
    return createCategoryAction(data)
  }

  return (
    <div>
      <PageHeader title="Categories" description="Manage tourist spot categories." />
      <TaxonomyTable
        title="Categories"
        items={categories.map((c: CategoryListItem) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          icon: c.icon,
          isActive: c.isActive,
          _count: c._count,
        }))}
        onSave={handleSave}
      />
    </div>
  )
}
