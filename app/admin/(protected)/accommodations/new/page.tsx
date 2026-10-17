import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { AccommodationForm } from "@/components/features/admin/accommodations/accommodation-form"
import { getAmenities } from "@/lib/services/amenities.service"
import { getAvailableManagers, getSpotOptions } from "@/lib/services/tourist-spots.service"

export const metadata: Metadata = {
  title: "Add Accommodation",
  description: "Create a new accommodation listing.",
}

export default async function NewAccommodationPage() {
  const [amenities, managers, spots] = await Promise.all([
    getAmenities(true),
    getAvailableManagers(),
    getSpotOptions(),
  ])

  return (
    <div>
      <PageHeader title="Add Accommodation" description="Create a new accommodation listing for Naawan">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/accommodations">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Accommodations
          </Link>
        </Button>
      </PageHeader>

      <AccommodationForm mode="create" amenities={amenities} managers={managers} spots={spots} />
    </div>
  )
}
