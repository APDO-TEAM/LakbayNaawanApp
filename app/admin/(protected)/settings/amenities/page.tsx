import type { Metadata } from "next"
import { getAmenities } from "@/lib/services/amenities.service"
import { TaxonomyTable } from "@/components/features/admin/taxonomy/taxonomy-table"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Amenities" }

// System Configuration (#336–#338): name-only forms, Activate/Deactivate in the table, duplicate names refused
export default async function AmenitiesPage() {
  const rows = await getAmenities(true)
  return (
    <div>
      <PageHeader title="Amenities" description="Amenities that tourist spots and accommodations can offer (Parking, Restroom, Food Stalls…)." />
      <TaxonomyTable kind="amenity" title="Amenities" singular="Amenity" countLabel="Tourist Spots"
        items={rows.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, count: c._count.spots }))} />
    </div>
  )
}
