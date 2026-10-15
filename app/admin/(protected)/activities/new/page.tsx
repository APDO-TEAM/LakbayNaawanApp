import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { ActivityListingForm } from "@/components/features/admin/activities/activity-listing-form"

export const metadata: Metadata = {
  title: "Add Activity",
  description: "Create a new browsable activity listing.",
}

export default function NewActivityPage() {
  return (
    <div>
      <PageHeader title="Add Activity" description="Create an official activity. Destinations then offer it from their manager panel.">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/activities">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Activities
          </Link>
        </Button>
      </PageHeader>

      <ActivityListingForm mode="create" />
    </div>
  )
}
