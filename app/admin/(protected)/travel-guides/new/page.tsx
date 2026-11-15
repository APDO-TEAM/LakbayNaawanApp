import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TravelGuideForm } from "@/components/features/admin/travel-guides/travel-guide-form"
import { getTravelGuideFormOptions } from "@/lib/services/spot-travel-guide.service"

export const metadata: Metadata = { title: "Add Travel Guide" }

export default async function NewTravelGuidePage() {
  const options = await getTravelGuideFormOptions()
  return (
    <div>
      <PageHeader title="Add Travel Guide" description="Step-by-step rides from Naawan Bus Terminal to a tourist spot." />
      <TravelGuideForm mode="create" {...options} />
    </div>
  )
}
