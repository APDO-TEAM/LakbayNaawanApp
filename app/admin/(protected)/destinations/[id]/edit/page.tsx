import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { getSpotById, getAvailableManagers } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { getActivities } from "@/lib/services/activities.service"
import { getDiningOptions } from "@/lib/services/dining.service"
import { TouristSpotForm } from "@/components/features/admin/destinations/tourist-spot-form"
import { SpotImageManager } from "@/components/features/admin/destinations/spot-image-manager"
import { AdminCottageRates } from "@/components/features/admin/destinations/admin-cottage-rates"
import { EntranceFeeScheduleManager } from "@/components/features/admin/destinations/entrance-fee-schedule-manager"
import { getFeeSchedules } from "@/lib/services/fee-schedule.service"
import type { SpotStatus } from "@/types/spot"

type SpotAmenityItem = NonNullable<Awaited<ReturnType<typeof getSpotById>>>["amenities"][number]
type SpotActivityItem = NonNullable<Awaited<ReturnType<typeof getSpotById>>>["activities"][number]
type SpotDiningItem = NonNullable<Awaited<ReturnType<typeof getSpotById>>>["diningOptions"][number]

interface EditPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditPageProps): Promise<Metadata> {
  const { id } = await params
  const spot = await getSpotById(id)
  return { title: spot ? `Edit: ${spot.name}` : "Edit Spot" }
}

export default async function EditDestinationPage({ params }: EditPageProps) {
  const { id } = await params
  const [spot, categories, amenities, activities, managers, feeSchedules, diningOptions] = await Promise.all([
    getSpotById(id),
    getCategories(true),
    getAmenities(true),
    getActivities(true),
    getAvailableManagers(),
    getFeeSchedules(id),
    getDiningOptions(),
  ])

  if (!spot) notFound()

  const COTTAGE_KEYWORDS = ["cottage", "room", "hut", "kubo"]
  const cottageRates = spot.fareRates.filter((r) =>
    COTTAGE_KEYWORDS.some((k) => r.label.toLowerCase().includes(k))
  )

  const defaultValues = {
    name: spot.name,
    slug: spot.slug,
    shortDesc: spot.shortDesc,
    description: spot.description,
    address: spot.address,
    barangay: spot.barangay ?? undefined,
    lat: spot.lat,
    lng: spot.lng,
    categoryId: spot.categoryId ?? undefined,
    amenityIds: spot.amenities.map((a: SpotAmenityItem) => a.id),
    activityIds: spot.activities.map((a: SpotActivityItem) => a.id),
    diningIds: spot.diningOptions.map((d: SpotDiningItem) => d.id),
    themes: spot.themes,
    adultFee: spot.adultFee ?? undefined,
    childFee: spot.childFee ?? undefined,
    seniorFee: spot.seniorFee ?? undefined,
    openingTime: spot.openingTime ?? undefined,
    closingTime: spot.closingTime ?? undefined,
    contactPhone: spot.contactPhone ?? undefined,
    contactEmail: spot.contactEmail ?? undefined,
    website: spot.website ?? undefined,
    facebookUrl: spot.facebookUrl ?? undefined,
    googleMapsUrl: spot.googleMapsUrl ?? undefined,
    safetyNotes: spot.safetyNotes ?? undefined,
    travelTips: spot.travelTips ?? undefined,
    rulesAndRegulations: spot.rulesAndRegulations ?? undefined,
    status: spot.status as SpotStatus,
    featured: spot.featured,
    managerId: spot.managerId ?? undefined,
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Edit: ${spot.name}`}
        description="Update the details for this tourist spot."
      />
      <SpotImageManager spotId={id} images={spot.images} />
      <EntranceFeeScheduleManager spotId={id} initialSchedules={feeSchedules} />
      <AdminCottageRates spotId={id} initialRates={cottageRates} />
      <TouristSpotForm
        mode="edit"
        spotId={id}
        defaultValues={defaultValues}
        categories={categories}
        amenities={amenities}
        activities={activities}
        diningOptions={diningOptions}
        managers={managers}
      />
    </div>
  )
}
