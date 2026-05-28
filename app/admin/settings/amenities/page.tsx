import type { Metadata } from "next"
import { getAmenities } from "@/lib/services/amenities.service"
import type { Prisma } from "@prisma/client"

type AmenityWithCount = Prisma.AmenityGetPayload<{ include: { _count: { select: { spots: true } } } }>
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { createAmenityAction, updateAmenityAction } from "./actions"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Amenities" }

export default async function AmenitiesPage() {
  const amenities = await getAmenities(true)

  async function handleSave(id: string | null, data: Record<string, unknown>) {
    "use server"
    if (id) return updateAmenityAction(id, data)
    return createAmenityAction(data)
  }

  return (
    <div>
      <PageHeader title="Amenities" description="Manage available amenities for tourist spots." />
      <TaxonomyTable
        title="Amenities"
        items={amenities.map((a: AmenityWithCount) => ({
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
