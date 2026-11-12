import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ActivityListingForm } from "@/components/features/admin/activities/activity-listing-form"

export const metadata: Metadata = {
  title: "Add Category",
  description: "Create an official Things to Do category.",
}

export default function NewActivityPage() {
  return (
    <div>
      <PageHeader title="Add Category" description="Create an official Things to Do category. Tourist spots then offer it from their manager panel." />

      <ActivityListingForm mode="create" />
    </div>
  )
}
