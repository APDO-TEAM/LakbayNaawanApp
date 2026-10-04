import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Sparkles, MapPin, Banknote, Clock } from "lucide-react"
import { getPublicActivityListings, getActiveAdvertisements } from "@/lib/services/activities.service"
import { EmptyState } from "@/components/shared/empty-state"
import { formatCurrency } from "@/lib/utils/format"

export const metadata: Metadata = {
  title: "Activities",
  description: "Explore activities and tours in Naawan, Misamis Oriental.",
}

export const dynamic = "force-dynamic"

type ActivityItem = Awaited<ReturnType<typeof getPublicActivityListings>>["activities"][number]
type AdItem = Awaited<ReturnType<typeof getActiveAdvertisements>>[number]

export default async function ActivitiesPage() {
  const [{ activities, total }, ads] = await Promise.all([
    getPublicActivityListings({ pageSize: 50 }),
    getActiveAdvertisements(),
  ])

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100">
              <Sparkles className="h-5 w-5 text-violet-600" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">
              Activities
            </h1>
          </div>
          <p className="text-base sm:text-lg text-stone-600 mt-2">
            {total} activit{total !== 1 ? "ies" : "y"} to try while you&apos;re in Naawan
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Active advertisements */}
        {ads.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ads.map((ad: AdItem) => (
              <Link
                key={ad.id}
                href={`/activities/${ad.activity.slug}`}
                className="relative rounded-2xl overflow-hidden h-40 group"
              >
                <Image src={ad.imageUrl} alt={ad.title} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 640px) 100vw, 33vw" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <span className="inline-block rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white mb-1">
                    FEATURED
                  </span>
                  <p className="text-white font-bold leading-tight">{ad.title}</p>
                  {ad.description && <p className="text-white/80 text-xs line-clamp-1">{ad.description}</p>}
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Activity grid */}
        {activities.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No activities found"
            description="More activities are being added regularly."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {activities.map((activity: ActivityItem) => (
              <Link
                key={activity.id}
                href={`/activities/${activity.slug}`}
                className="bg-white rounded-2xl border border-stone-100 overflow-hidden hover:shadow-md hover:border-stone-200 transition-all"
              >
                <div className="relative h-40 bg-stone-100 overflow-hidden">
                  {activity.coverImage ? (
                    <Image src={activity.coverImage} alt={activity.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-violet-50">
                      <Sparkles className="h-10 w-10 text-violet-200" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-stone-900 text-base leading-tight mb-1">{activity.name}</h3>
                  {activity.description && <p className="text-sm text-stone-500 line-clamp-2 mb-2">{activity.description}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                    {activity.price != null && (
                      <span className="flex items-center gap-1">
                        <Banknote className="h-3.5 w-3.5" />
                        {formatCurrency(activity.price)}
                      </span>
                    )}
                    {activity.scheduleInfo && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {activity.scheduleInfo}
                      </span>
                    )}
                    {activity.associatedSpot && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {activity.associatedSpot.name}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
