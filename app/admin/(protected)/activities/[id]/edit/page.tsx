import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getActivityById } from "@/lib/services/activities.service"
import { getOfferingsForActivity } from "@/lib/services/activity-offerings.service"
import { ActivityOfferingsAdmin } from "@/components/features/admin/activities/activity-offerings-admin"
import { ActivityListingForm } from "@/components/features/admin/activities/activity-listing-form"
import { ActivityImageManager } from "@/components/features/admin/activities/activity-image-manager"

interface EditActivityPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditActivityPageProps): Promise<Metadata> {
  const { id } = await params
  const activity = await getActivityById(id)
  return { title: activity ? `Edit: ${activity.name}` : "Edit Activity" }
}

export default async function EditActivityPage({ params }: EditActivityPageProps) {
  const { id } = await params
  const [activity, offerings] = await Promise.all([getActivityById(id), getOfferingsForActivity(id)])

  if (!activity) notFound()

  const defaultValues = {
    name: activity.name,
    icon: activity.icon ?? "other",
    description: activity.description ?? undefined,
    isActive: activity.isActive,
  }

  return (
    <div className="space-y-8">
      <PageHeader title={`Edit: ${activity.name}`} description="Update the details for this activity.">
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/activities">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Activities
          </Link>
        </Button>
      </PageHeader>

      <ActivityImageManager activityId={id} images={activity.images} coverImage={activity.coverImage} />

      <ActivityListingForm mode="edit" activityId={id} defaultValues={defaultValues} />

      <ActivityOfferingsAdmin activityId={id} offerings={offerings.map((o) => ({ ...o, photoUrl: o.photoUrls[0] ?? o.photoUrl }))} />
    </div>
  )
}
