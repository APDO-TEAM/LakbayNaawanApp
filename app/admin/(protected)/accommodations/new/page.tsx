import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AccommodationForm } from "@/components/features/admin/accommodations/accommodation-form"
import { getAmenities } from "@/lib/services/amenities.service"
import { getAvailableManagers, getSpotOptions } from "@/lib/services/tourist-spots.service"

export const metadata: Metadata = {
  title: "Add Accommodation",
  description: "Create a new accommodation listing.",
}

export default async function NewAccommodationPage() {
  const [amenities, managers, spots] = await Promise.all([
    getAmenities(true),
    getAvailableManagers(),
    getSpotOptions(),
  ])

  return (
    <div>
      <PageHeader title="Add Accommodation" description="Create a new accommodation listing for Naawan" />

      <AccommodationForm mode="create" amenities={amenities} managers={managers} spots={spots} />
    </div>
  )
}
