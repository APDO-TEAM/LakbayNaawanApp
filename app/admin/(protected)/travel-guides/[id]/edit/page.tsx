import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { TravelGuideForm } from "@/components/features/admin/travel-guides/travel-guide-form"
import { getSpotTravelGuide, getTravelGuideFormOptions } from "@/lib/services/spot-travel-guide.service"

export const metadata: Metadata = { title: "Edit Travel Guide" }

export default async function EditTravelGuidePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [guide, options] = await Promise.all([getSpotTravelGuide(id), getTravelGuideFormOptions()])
  if (!guide) notFound()
  const spotName = options.spots.find((s) => s.id === guide.spotId)?.name
  return (
    <div>
      <PageHeader title={spotName ? `Edit Travel Guide: ${spotName}` : "Edit Travel Guide"} description="Step-by-step rides from Naawan Bus Terminal to this tourist spot." />
      <TravelGuideForm
        mode="edit"
        guideId={id}
        {...options}
        defaultValues={{
          spotId: guide.spotId,
          estimatedTravelTime: guide.estimatedTravelTime,
          isActive: guide.isActive,
          steps: guide.steps.map((s) => ({ transportType: s.transportType, instruction: s.instruction, boardingLocation: s.boardingLocation, dropOffLocation: s.dropOffLocation, fareRouteId: s.fareRouteId, fare: s.fare })),
        }}
      />
    </div>
  )
}
