import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getCategories } from "@/lib/services/categories.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { getActivities } from "@/lib/services/activities.service"
import { getAvailableManagers } from "@/lib/services/tourist-spots.service"
import { getDiningOptions } from "@/lib/services/dining.service"
import { TouristSpotForm } from "@/components/features/admin/destinations/tourist-spot-form"

export const metadata: Metadata = { title: "Add Tourist Spot" }

export default async function NewDestinationPage() {
  const [categories, amenities, activities, managers, diningOptions] = await Promise.all([
    getCategories(true),
    getAmenities(true),
    getActivities(true),
    getAvailableManagers(),
    getDiningOptions(),
  ])

  return (
    <div>
      <PageHeader
        title="Add Tourist Spot"
        description="Create a new tourist destination in Naawan."
      />
      <TouristSpotForm
        mode="create"
        categories={categories}
        amenities={amenities}
        activities={activities}
        diningOptions={diningOptions}
        managers={managers}
      />
    </div>
  )
}
