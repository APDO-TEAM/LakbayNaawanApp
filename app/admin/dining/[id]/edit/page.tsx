import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getDiningById } from "@/lib/services/dining.service"
import { DiningForm } from "@/components/features/admin/dining/dining-form"
import { DiningImageManager } from "@/components/features/admin/dining/dining-image-manager"
import type { DiningStatus, MealType } from "@prisma/client"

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
  const dining = await getDiningById(id)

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
    cuisineType: dining.cuisineType ?? undefined,
    mealTypes: dining.mealTypes as MealType[],
    priceRangeMin: dining.priceRangeMin ?? undefined,
    priceRangeMax: dining.priceRangeMax ?? undefined,
    openingTime: dining.openingTime ?? undefined,
    closingTime: dining.closingTime ?? undefined,
    contactPhone: dining.contactPhone ?? undefined,
    contactEmail: dining.contactEmail ?? undefined,
    website: dining.website ?? undefined,
    facebookUrl: dining.facebookUrl ?? undefined,
    googleMapsUrl: dining.googleMapsUrl ?? undefined,
    specialties: dining.specialties ?? undefined,
    notes: dining.notes ?? undefined,
    status: dining.status as DiningStatus,
    featured: dining.featured,
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Edit: ${dining.name}`}
        description="Update the details for this dining establishment."
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/dining">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Dining
          </Link>
        </Button>
      </PageHeader>

      <DiningImageManager diningId={id} images={dining.images} />

      <DiningForm
        mode="edit"
        diningId={id}
        defaultValues={defaultValues}
      />
    </div>
  )
}
