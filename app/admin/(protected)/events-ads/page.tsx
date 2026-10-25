import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getActivityAdvertisements, getActivityListings } from "@/lib/services/activities.service"
import { ActivityAdManager } from "@/components/features/admin/activities/activity-ad-manager"

export const metadata: Metadata = {
  title: "Events Ads",
  description: "Manage scheduled event advertisements.",
}

export default async function EventsAdsPage() {
  const [ads, { activities }] = await Promise.all([
    getActivityAdvertisements(),
    getActivityListings({ pageSize: 200 }),
  ])

  return (
    <div>
      <PageHeader
        title="Events Ads"
        description="Create scheduled event posters — each one only shows publicly during its active date range."
      />
      <ActivityAdManager ads={ads} activities={activities} />
    </div>
  )
}
