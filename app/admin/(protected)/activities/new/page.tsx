import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { ActivityListingForm } from "@/components/features/admin/activities/activity-listing-form"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"

export const metadata: Metadata = {
  title: "Add Activity",
  description: "Create a new browsable activity listing.",
}

export default async function NewActivityPage() {
  const spots = await getSpotOptions()

  return (
    <div>
      <PageHeader title="Add Activity" description="Create a new browsable activity for Naawan">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/activities">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Activities
          </Link>
        </Button>
      </PageHeader>

      <ActivityListingForm mode="create" spots={spots} />
    </div>
  )
}
