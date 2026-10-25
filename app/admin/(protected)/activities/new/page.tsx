import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ActivityListingForm } from "@/components/features/admin/activities/activity-listing-form"

export const metadata: Metadata = {
  title: "Add Activity",
  description: "Create a new browsable activity listing.",
}

export default function NewActivityPage() {
  return (
    <div>
      <PageHeader title="Add Activity" description="Create an official activity. Destinations then offer it from their manager panel." />

      <ActivityListingForm mode="create" />
    </div>
  )
}
