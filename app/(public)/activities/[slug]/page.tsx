import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { MapPin, ArrowLeft } from "lucide-react"
import { getActivityBySlug } from "@/lib/services/activities.service"
import { getPublicOfferingsForActivity } from "@/lib/services/activity-offerings.service"
import { ActivityIcon } from "@/components/shared/activity-icon"
import { EmptyState } from "@/components/shared/empty-state"

interface ActivityDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: ActivityDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const activity = await getActivityBySlug(slug)
  if (!activity || !activity.isActive) return { title: "Activity Not Found" }
  return {
    title: `${activity.name} in Naawan`,
    description: activity.description ?? undefined,
    openGraph: {
      title: `${activity.name} | LakbayNaawan`,
      images: activity.coverImage ? [{ url: activity.coverImage }] : [],
      type: "article",
    },
  }
}

/** All tourist spots currently offering this activity (Revision Report §17.6). */
export default async function ActivityDetailPage({ params }: ActivityDetailPageProps) {
  const { slug } = await params
  const activity = await getActivityBySlug(slug)
  if (!activity || !activity.isActive) notFound()
  const offerings = await getPublicOfferingsForActivity(activity.id)

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="relative h-56 sm:h-72 overflow-hidden">
        {activity.coverImage ? (
          <Image src={activity.coverImage} alt={activity.name} fill className="object-cover" priority sizes="100vw" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600/80 to-sky-500/60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link href="/activities" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 transition-colors">
              <ArrowLeft className="h-4 w-4" />Back to Activities
            </Link>
            <h1 className="flex items-center gap-3 text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
              <ActivityIcon icon={activity.icon} className="h-8 w-8 sm:h-10 sm:w-10" />{activity.name}
            </h1>
            {activity.description && <p className="mt-2 max-w-2xl text-white/85">{activity.description}</p>}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <h2 className="text-lg font-semibold text-stone-900 mb-4">
          Where to go {activity.name.toLowerCase()} in Naawan <span className="font-normal text-stone-400">({offerings.length})</span>
        </h2>
        {offerings.length === 0 ? (
          <EmptyState icon={MapPin} title="No tourist spots offer this right now" description="Check back soon." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {offerings.map((o) => {
              const photo = o.photoUrls[0] ?? o.photoUrl ?? o.spot.coverImage
              return (
                <div key={o.id} className="flex flex-col bg-white rounded-2xl border border-stone-100 overflow-hidden">
                  <Link href={`/activities/${activity.slug}/${o.spot.slug}`} className="relative block h-44 bg-stone-100">
                    {photo && <Image src={photo} alt={`${activity.name} at ${o.spot.name}`} fill className="object-cover" sizes="(max-width: 640px) 100vw, 33vw" />}
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-bold text-stone-900"><Link href={`/activities/${activity.slug}/${o.spot.slug}`} className="hover:text-emerald-700">{o.spot.name}</Link></h3>
                    {(o.spot.barangay || o.spot.address) && (
                      <p className="flex items-center gap-1 text-xs text-stone-500 mt-0.5"><MapPin className="h-3 w-3" />{o.spot.barangay ? `Brgy. ${o.spot.barangay}, Naawan` : o.spot.address}</p>
                    )}
                    <p className="text-sm text-stone-600 mt-2 line-clamp-3">{o.description || o.spot.shortDesc}</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Link href={`/activities/${activity.slug}/${o.spot.slug}`} className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                        {activity.name} Details
                      </Link>
                      <Link href={`/destinations/${o.spot.slug}`} className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">
                        View Destination
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
