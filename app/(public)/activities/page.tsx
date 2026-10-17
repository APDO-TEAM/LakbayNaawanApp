import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Sparkles, MapPin, ArrowRight, LayoutGrid } from "lucide-react"
import { getActiveAdvertisements } from "@/lib/services/activities.service"
import { getPublicActivitiesWithSpots } from "@/lib/services/activity-offerings.service"
import { ActivityIcon } from "@/components/shared/activity-icon"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = {
  title: "Activities",
  description: "Explore activities in Naawan, Misamis Oriental, and the tourist spots that offer them.",
}

export const dynamic = "force-dynamic"

type AdItem = Awaited<ReturnType<typeof getActiveAdvertisements>>[number]

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [{ type }, activities, ads] = await Promise.all([searchParams, getPublicActivitiesWithSpots(), getActiveAdvertisements()])
  const selected = activities.find((a) => a.slug === type) ?? null
  const shown = selected ? [selected] : activities

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="relative overflow-hidden">
        <Image src="/naawan-cover.jpg" alt="" fill priority className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/85 via-emerald-900/60 to-emerald-900/20" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex items-center gap-4 sm:gap-5">
          <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/95 shadow-lg">
            <Sparkles className="h-8 w-8 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight">Activities</h1>
            <p className="mt-2 max-w-xl text-base sm:text-lg text-white/85">
              {`${activities.length} ${activities.length === 1 ? "activity" : "activities"} to try while you're in Naawan — pick one to see where you can do it.`}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {activities.length > 0 && (
          <nav aria-label="Filter activities" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
            <FilterPill href="/activities" active={!selected} label="All Activities"><LayoutGrid className="h-4 w-4" /></FilterPill>
            {activities.map((a) => (
              <FilterPill key={a.id} href={`/activities?type=${a.slug}`} active={selected?.id === a.id} label={a.name}>
                <ActivityIcon icon={a.icon} className="h-4 w-4" />
              </FilterPill>
            ))}
          </nav>
        )}

        {!selected && ads.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ads.map((ad: AdItem) => (
              <Link key={ad.id} href={`/activities/${ad.activity.slug}`} className="relative rounded-2xl overflow-hidden h-40 group">
                <Image src={ad.imageUrl} alt={ad.title} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 640px) 100vw, 33vw" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <span className="inline-block rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white mb-1">FEATURED</span>
                  <p className="text-white font-bold leading-tight">{ad.title}</p>
                  {ad.description && <p className="text-white/80 text-xs line-clamp-1">{ad.description}</p>}
                </div>
              </Link>
            ))}
          </div>
        )}

        {activities.length === 0 ? (
          <EmptyState icon={Sparkles} title="No activities yet" description="Activities appear here as soon as a destination in Naawan offers them." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {shown.map((activity) => (
              <div key={activity.id} className="flex flex-col bg-white rounded-2xl border border-stone-100 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-100 transition-all">
                <div className="relative h-44 bg-emerald-50 overflow-hidden">
                  {activity.cardImage ? (
                    <Image src={activity.cardImage} alt={activity.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center"><ActivityIcon icon={activity.icon} className="h-10 w-10 text-emerald-200" /></div>
                  )}
                </div>
                <div className="relative flex flex-1 flex-col px-5 pb-5 pt-9">
                  <span className="absolute -top-8 left-5 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white text-emerald-600 shadow-md">
                    <ActivityIcon icon={activity.icon} className="h-7 w-7" />
                  </span>
                  <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1">{activity.name}</h3>
                  {activity.description && <p className="text-sm text-stone-500 line-clamp-2 mb-3">{activity.description}</p>}
                  <p className="mt-auto flex items-start gap-1.5 text-xs text-stone-600">
                    <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
                    <span>
                      <span className="block font-semibold text-stone-800">{activity.spotCount} tourist spot{activity.spotCount !== 1 ? "s" : ""}</span>
                      {activity.spotNames.slice(0, 3).join(", ")}
                      {activity.spotCount > 3 && ` +${activity.spotCount - 3} more`}
                    </span>
                  </p>
                  <Link href={`/activities/${activity.slug}`} className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
                    View Tourist Spots <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function FilterPill({ href, active, label, children }: { href: string; active: boolean; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={active ? "page" : undefined}
      className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
        active ? "bg-emerald-700 text-white shadow-sm" : "bg-white text-stone-700 border border-stone-200 hover:border-emerald-300 hover:text-emerald-700"
      }`}>
      {children}{label}
    </Link>
  )
}
