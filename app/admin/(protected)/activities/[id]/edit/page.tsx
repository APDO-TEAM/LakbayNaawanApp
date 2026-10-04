import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getActivityById } from "@/lib/services/activities.service"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"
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
  const [activity, spots] = await Promise.all([getActivityById(id), getSpotOptions()])

  if (!activity) notFound()

  const defaultValues = {
    name: activity.name,
    slug: activity.slug,
    icon: activity.icon ?? undefined,
    description: activity.description ?? undefined,
    price: activity.price ?? undefined,
    scheduleInfo: activity.scheduleInfo ?? undefined,
    associatedSpotId: activity.associatedSpot?.id ?? undefined,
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

      <ActivityListingForm mode="edit" activityId={id} defaultValues={defaultValues} spots={spots} />
    </div>
  )
}
