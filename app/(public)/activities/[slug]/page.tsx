import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowRight, MapPin } from "lucide-react"
import { ActivityHero, type ActivityPhoto } from "@/components/features/activities/activity-hero"
import { getActivityBySlug } from "@/lib/services/activities.service"
import { getPublicOfferingsForActivity } from "@/lib/services/activity-offerings.service"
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
  // Managers' photos of this activity, each kept with its tourist spot (#147)
  const photos: ActivityPhoto[] = offerings.flatMap((o) =>
    [...new Set(o.photoUrls.length ? o.photoUrls : o.photoUrl ? [o.photoUrl] : [])].map((url) => ({ url, spotName: o.spot.name }))
  )

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      {/* Admin cover = hero; managers' photos = carousel (#147) */}
      <ActivityHero name={activity.name} cover={activity.coverImage} photos={photos} />

      <section aria-label={`Where to go ${activity.name.toLowerCase()} in Naawan`} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            Where to go {activity.name.toLowerCase()} in Naawan <span className="font-semibold text-stone-400">({offerings.length})</span>
          </h2>
        </div>
        {offerings.length === 0 ? (
          <EmptyState icon={MapPin} title="No tourist spots offer this right now" description="Check back soon." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {offerings.map((o) => {
              const photo = o.photoUrls[0] ?? o.photoUrl ?? o.spot.coverImage
              return (
                // The whole card opens this activity at that tourist spot (Revision Report v4 §2)
                <Link key={o.id} href={`/activities/${activity.slug}/${o.spot.slug}`} aria-label={o.spot.name}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                    {photo && <Image src={photo} alt={`${activity.name} at ${o.spot.name}`} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />}
                  </div>
                  {/* Its own photo, name, location, and the way in (#147) */}
                  <div className="flex flex-1 items-center gap-4 p-5">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-bold leading-tight text-stone-900 group-hover:text-emerald-700">{o.spot.name}</h3>
                      {(o.spot.barangay || o.spot.address) && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-stone-600">
                          <MapPin className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span className="truncate">{o.spot.barangay ? `Brgy. ${o.spot.barangay}, Naawan` : o.spot.address}</span>
                        </p>
                      )}
                    </div>
                    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                      <ArrowRight className="h-5 w-5" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
