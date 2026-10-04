import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Sparkles, MapPin, Banknote, Clock, ArrowLeft } from "lucide-react"
import { getActivityBySlug } from "@/lib/services/activities.service"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { formatCurrency } from "@/lib/utils/format"

type ActivityDetail = NonNullable<Awaited<ReturnType<typeof getActivityBySlug>>>
type ActivityImageItem = ActivityDetail["images"][number]

interface ActivityDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ActivityDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const activity = await getActivityBySlug(slug)
  if (!activity || !activity.isActive) return { title: "Activity Not Found" }

  return {
    title: activity.name,
    description: activity.description ?? undefined,
    openGraph: {
      title: `${activity.name} | LakbayNaawan`,
      images: activity.coverImage ? [{ url: activity.coverImage }] : [],
      type: "article",
    },
  }
}

export default async function ActivityDetailPage({ params }: ActivityDetailPageProps) {
  const { slug } = await params
  const activity = await getActivityBySlug(slug)
  if (!activity || !activity.isActive) notFound()

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="relative h-56 sm:h-72 lg:h-[380px] overflow-hidden">
        {activity.coverImage ? (
          <Image src={activity.coverImage} alt={activity.name} fill className="object-cover" priority sizes="100vw" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600/80 to-sky-500/60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link href="/activities" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Back to Activities
            </Link>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
              {activity.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-white/80 text-sm">
              {activity.price != null && (
                <div className="flex items-center gap-1">
                  <Banknote className="h-4 w-4" />
                  {formatCurrency(activity.price)}
                </div>
              )}
              {activity.scheduleInfo && (
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {activity.scheduleInfo}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About</h2>
              {activity.description ? (
                <p className="text-stone-600 leading-relaxed whitespace-pre-line">{activity.description}</p>
              ) : (
                <p className="text-stone-400 text-sm">No description available yet.</p>
              )}
            </div>

            {activity.images.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Photos</h2>
                <ImageGallery images={activity.images} spotName={activity.name} />
              </div>
            )}
          </div>

          <div className="space-y-4 lg:sticky lg:top-6 self-start">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-4">
              {activity.associatedSpot ? (
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-stone-500 text-xs mb-1">Associated Destination</p>
                    <Link href={`/destinations/${activity.associatedSpot.slug}`} className="font-medium text-emerald-700 hover:underline">
                      {activity.associatedSpot.name}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-stone-400">
                  <Sparkles className="h-4 w-4" />
                  Not tied to a specific destination.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
