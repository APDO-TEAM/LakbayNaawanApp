import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getDiningById, getDiningReviewToken } from "@/lib/services/dining.service"
import { DiningReviewQRCard } from "@/components/features/dining/dining-review-qr-card"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { getAvailableManagers } from "@/lib/services/tourist-spots.service"
import { DiningForm } from "@/components/features/admin/dining/dining-form"
import { DiningImageManager } from "@/components/features/admin/dining/dining-image-manager"
import type { DiningCategory, DiningAvailability } from "@prisma/client"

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
  const [dining, tags, managers, reviewToken] = await Promise.all([
    getDiningById(id),
    getDiningTags(true),
    getAvailableManagers(),
    getDiningReviewToken(id),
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
    tagIds: dining.tags.map((t: DiningTagItem) => t.id),
    managerId: dining.managerId ?? undefined,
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

      {reviewToken && <DiningReviewQRCard diningId={id} reviewToken={reviewToken} name={dining.name} />}

      <DiningForm
        mode="edit"
        diningId={id}
        defaultValues={defaultValues}
        coverImage={dining.coverImage}
        tags={tags}
        managers={managers}
      />
    </div>
  )
}
