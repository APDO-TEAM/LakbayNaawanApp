import type { Metadata } from "next"
import Link from "next/link"
import { Hotel, Star, ExternalLink } from "lucide-react"
import { getManagerAccommodation } from "@/lib/auth/ownership"
import { getAccommodationById } from "@/lib/services/accommodations.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { ManagerAccommodationForm } from "@/components/features/manager/accommodations/manager-accommodation-form"
import { ManagerAccommodationImageManager } from "@/components/features/manager/accommodations/manager-accommodation-image-manager"
import { ManagerRoomTypeManager } from "@/components/features/manager/accommodations/manager-room-type-manager"

export const metadata: Metadata = {
  title: "My Accommodation",
  description: "View and manage your accommodation.",
}

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-700 border-emerald-200",
  DRAFT: "bg-amber-100 text-amber-700 border-amber-200",
  ARCHIVED: "bg-stone-100 text-stone-600 border-stone-200",
}

interface ManagerAccommodationPageProps {
  searchParams: Promise<{ accommodationId?: string }>
}

export default async function ManagerAccommodationPage({ searchParams }: ManagerAccommodationPageProps) {
  const { accommodationId } = await searchParams
  const accommodationSummary = await getManagerAccommodation(accommodationId)

  if (!accommodationSummary) {
    return (
      <div>
        <PageHeader title="My Accommodation" />
        <EmptyState
          icon={Hotel}
          title="No accommodation assigned"
          description="You have not been assigned to manage an accommodation. Contact the system administrator to get assigned."
          className="mt-8"
        />
      </div>
    )
  }

  const [accommodation, amenities] = await Promise.all([
    getAccommodationById(accommodationSummary.id),
    getAmenities(true),
  ])
  if (!accommodation) return null

  const defaultValues = {
    shortDesc: accommodation.shortDesc,
    description: accommodation.description,
    contactPhone: accommodation.contactPhone ?? undefined,
    contactEmail: accommodation.contactEmail ?? undefined,
    website: accommodation.website ?? undefined,
    facebookUrl: accommodation.facebookUrl ?? undefined,
    googleMapsUrl: accommodation.googleMapsUrl ?? undefined,
    amenityIds: accommodation.amenities.map((a) => a.id),
  }

  return (
    <div className="space-y-8">
      <PageHeader title={accommodation.name} description={accommodation.shortDesc}>
        <Button asChild variant="outline" className="rounded-xl" size="sm">
          <Link href={`/accommodations/${accommodation.slug}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="mr-2 h-4 w-4" />
            View Public Page
          </Link>
        </Button>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className={`rounded-full text-xs px-3 py-1 ${STATUS_COLORS[accommodation.status] ?? ""}`}>
          {accommodation.status}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-stone-500">Rating</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50">
              <Star className="h-5 w-5 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-stone-900">{accommodation.rating.toFixed(1)}</p>
            <p className="text-xs text-stone-500 mt-1">{accommodation.reviewCount} review{accommodation.reviewCount !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
      </div>

      <ManagerAccommodationImageManager accommodationId={accommodation.id} images={accommodation.images} />
      <ManagerRoomTypeManager accommodationId={accommodation.id} initialRoomTypes={accommodation.roomTypes} />

      <div>
        <h2 className="text-xl font-semibold text-stone-900 mb-4">Edit Information</h2>
        <p className="text-sm text-stone-500 mb-6">
          You can update descriptions, amenities, and contact details. Status and location are managed by the admin.
        </p>
        <ManagerAccommodationForm accommodationId={accommodation.id} defaultValues={defaultValues} amenities={amenities} />
      </div>
    </div>
  )
}
