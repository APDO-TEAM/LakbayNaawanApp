import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getActivityAdvertisements, getActivityListings } from "@/lib/services/activities.service"
import { ActivityAdManager } from "@/components/features/admin/activities/activity-ad-manager"

export const metadata: Metadata = {
  title: "Activity Advertisements",
  description: "Manage scheduled advertisements for activities.",
}

export default async function ActivityAdsPage() {
  const [ads, { activities }] = await Promise.all([
    getActivityAdvertisements(),
    getActivityListings({ pageSize: 200 }),
  ])

  return (
    <div>
      <PageHeader
        title="Activity Advertisements"
        description="Create scheduled promotional banners for activities — each one only shows publicly during its active date range."
      />
      <ActivityAdManager ads={ads} activities={activities} />
    </div>
  )
}
