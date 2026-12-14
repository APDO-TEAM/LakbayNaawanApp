import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { getDiningById, getDiningReviewToken } from "@/lib/services/dining.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { getAvailableManagers } from "@/lib/services/tourist-spots.service"
import { DiningForm } from "@/components/features/admin/dining/dining-form"
import { getPhysicalPlaceOptions } from "@/lib/services/review-place.service"
import { DiningImageManager } from "@/components/features/admin/dining/dining-image-manager"
import type { DiningCategory, DiningAvailability } from "@prisma/client"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"

type DiningTagItem = NonNullable<Awaited<ReturnType<typeof getDiningById>>>["tags"][number]

interface EditDiningPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditDiningPageProps): Promise<Metadata> {
  const { id } = await params
  const dining = await getDiningById(id)
  return { title: dining ? `Edit: ${dining.name}` : "Edit Dining" }
}

export default async function EditDiningPage({ params }: EditDiningPageProps) {
  const { id } = await params
  const [dining, tags, managers, reviewToken, places] = await Promise.all([
    getDiningById(id),
    getDiningTags(true),
    getAvailableManagers(),
    getDiningReviewToken(id),
    getPhysicalPlaceOptions(),
  ])

  if (!dining) notFound()

  const defaultValues = {
    name: dining.name,
    slug: dining.slug,
    shortDesc: dining.shortDesc,
    description: dining.description,
    address: dining.address,
    barangay: dining.barangay ?? undefined,
    lat: dining.lat ?? undefined,
    lng: dining.lng ?? undefined,
    recommendedMeals: dining.recommendedMeals as DiningCategory[],
    priceMin: dining.priceMin ?? undefined,
    priceMax: dining.priceMax ?? undefined,
    availability: dining.availability as DiningAvailability,
    contactPhone: dining.contactPhone ?? undefined,
    website: dining.website ?? undefined,
    facebookUrl: dining.facebookUrl ?? undefined,
    googleMapsUrl: dining.googleMapsUrl ?? undefined,
    specialties: dining.specialties ?? undefined,
    notes: dining.notes ?? undefined,
    featured: dining.featured,
    openingTime: dining.openingTime ?? undefined,
    closingTime: dining.closingTime ?? undefined,
    avgWaitMinutes: dining.avgWaitMinutes ?? undefined,
    placeSpotId: dining.placeSpotId,
    placeAccommodationId: dining.placeAccommodationId,
    tagIds: dining.tags.map((t: DiningTagItem) => t.id),
    managerId: dining.managerId ?? undefined,
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Edit: ${dining.name}`}
        description="Update the details for this dining establishment."
       />

      <DiningImageManager diningId={id} images={dining.images} />

      {reviewToken && <EstablishmentQRSection member={{ diningId: id }} />}

      <DiningForm
        mode="edit"
        diningId={id}
        defaultValues={defaultValues}
        coverImage={dining.coverImage}
        tags={tags.filter((t) => t.isActive || dining.tags.some((x: DiningTagItem) => x.id === t.id))}
        managers={managers}
        places={places}
      />
    </div>
  )
}
