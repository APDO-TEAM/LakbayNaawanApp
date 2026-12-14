import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { getAccommodationById, getAccommodationReviewToken } from "@/lib/services/accommodations.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { getAvailableManagers, getSpotOptions } from "@/lib/services/tourist-spots.service"
import { AccommodationForm } from "@/components/features/admin/accommodations/accommodation-form"
import { AccommodationImageManager } from "@/components/features/admin/accommodations/accommodation-image-manager"
import { RoomTypeManager } from "@/components/features/admin/accommodations/room-type-manager"
import type { AccommodationInput } from "@/lib/validations/accommodation.schema"
import type { AccommodationStatus } from "@prisma/client"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"

type AccommodationAmenityItem = NonNullable<Awaited<ReturnType<typeof getAccommodationById>>>["amenities"][number]

interface EditAccommodationPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditAccommodationPageProps): Promise<Metadata> {
  const { id } = await params
  const accommodation = await getAccommodationById(id)
  return { title: accommodation ? `Edit: ${accommodation.name}` : "Edit Accommodation" }
}

export default async function EditAccommodationPage({ params }: EditAccommodationPageProps) {
  const { id } = await params
  const [accommodation, amenities, managers, reviewToken, spots] = await Promise.all([
    getAccommodationById(id),
    getAmenities(true),
    getAvailableManagers(),
    getAccommodationReviewToken(id),
    getSpotOptions(),
  ])

  if (!accommodation) notFound()

  const defaultValues = {
    name: accommodation.name,
    slug: accommodation.slug,
    shortDesc: accommodation.shortDesc,
    description: accommodation.description,
    address: accommodation.address,
    barangay: accommodation.barangay ?? undefined,
    lat: accommodation.lat ?? undefined,
    lng: accommodation.lng ?? undefined,
    status: accommodation.status as AccommodationStatus,
    featured: accommodation.featured,
    contactPhone: accommodation.contactPhone ?? undefined,
    contactEmail: accommodation.contactEmail ?? undefined,
    website: accommodation.website ?? undefined,
    facebookUrl: accommodation.facebookUrl ?? undefined,
    googleMapsUrl: accommodation.googleMapsUrl ?? undefined,
    amenityIds: accommodation.amenities.map((a: AccommodationAmenityItem) => a.id),
    managerId: accommodation.managerId ?? undefined,
    spotId: accommodation.spotId ?? undefined,
    accommodationType: (accommodation.accommodationType ?? "") as AccommodationInput["accommodationType"],
    checkInTime: accommodation.checkInTime ?? "",
    checkOutTime: accommodation.checkOutTime ?? "",
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Edit: ${accommodation.name}`}
        description="Update the details for this accommodation."
       />

      <AccommodationImageManager accommodationId={id} images={accommodation.images} />

      {reviewToken && <EstablishmentQRSection member={{ accommodationId: id }} />}
      <RoomTypeManager accommodationId={id} initialRoomTypes={accommodation.roomTypes} />

      <AccommodationForm
        mode="edit"
        accommodationId={id}
        defaultValues={defaultValues}
        coverImage={accommodation.coverImage}
        amenities={amenities.filter((a) => a.isActive || accommodation.amenities.some((x) => x.id === a.id))}
        managers={managers}
        spots={spots}
      />
    </div>
  )
}
