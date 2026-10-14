import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getTravelGuideById } from "@/lib/services/travel-guides.service"
import { TravelGuideForm } from "@/components/features/admin/travel-guides/travel-guide-form"
import { TravelGuideStepManager } from "@/components/features/admin/travel-guides/travel-guide-step-manager"

interface EditTravelGuidePageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditTravelGuidePageProps): Promise<Metadata> {
  const { id } = await params
  const guide = await getTravelGuideById(id)
  return { title: guide ? `Edit: ${guide.originCity} — ${guide.label}` : "Edit Travel Guide" }
}

export default async function EditTravelGuidePage({ params }: EditTravelGuidePageProps) {
  const { id } = await params
  const guide = await getTravelGuideById(id)

  if (!guide) notFound()

  return (
    <div className="space-y-8">
      <PageHeader title={`Edit: ${guide.originCity} — ${guide.label}`} description="Update this travel option.">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/travel-guides">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Travel Guides
          </Link>
        </Button>
      </PageHeader>

      <TravelGuideForm
        mode="edit"
        travelGuideId={id}
        defaultValues={{
          originCity: guide.originCity,
          label: guide.label,
          mapImageUrl: guide.mapImageUrl ?? undefined,
          googleMapsUrl: guide.googleMapsUrl ?? undefined,
          notes: guide.notes ?? undefined,
          isActive: guide.isActive,
        }}
      />

      <TravelGuideStepManager travelGuideId={id} initialSteps={guide.steps} />
    </div>
  )
}
