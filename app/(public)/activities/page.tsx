import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Sparkles } from "lucide-react"
import { getActiveAdvertisements } from "@/lib/services/activities.service"
import { getPublicActivitiesWithSpots } from "@/lib/services/activity-offerings.service"
import { EmptyState } from "@/components/shared/empty-state"
import { ResultsBar } from "@/components/shared/page-hero"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Activities",
  description: "Explore activities in Naawan, Misamis Oriental, and the tourist spots that offer them.",
}

export const dynamic = "force-dynamic"

type AdItem = Awaited<ReturnType<typeof getActiveAdvertisements>>[number]

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [{ type }, activities, ads] = await Promise.all([
    searchParams,
    getPublicActivitiesWithSpots(),
    getActiveAdvertisements(),
  ])
  // Banner: a beach/water activity photo (#137)
  const heroImage =
    (activities.find((a) => a.cardImage && /boat/i.test(a.name)) ?? activities.find((a) => a.cardImage && /swim|beach/i.test(a.name)) ?? activities.find((a) => a.cardImage))?.cardImage ?? "/naawan-cover.jpg"
  const selected = activities.find((a) => a.slug === type) ?? null
  const shown = selected ? [selected] : activities

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      {/* Only the title on a wide activity photo — no description, icon or decoration (#137) */}
      <section aria-label="Activities" className="relative overflow-hidden bg-emerald-950">
        <Image src={heroImage} alt="" fill priority sizes="100vw" quality={90} className="object-cover object-[center_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-black/10" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#fbf7f0]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-24 sm:pt-28 sm:pb-32">
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white [text-shadow:0_2px_12px_rgba(0,0,0,.35)]">Activities</h1>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-12 space-y-5">
        {activities.length > 0 && (
          <nav aria-label="Filter activities" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-1">
            <FilterPill href="/activities" active={!selected} label="All Activities" />
            {activities.map((a) => (
              <FilterPill key={a.id} href={`/activities?type=${a.slug}`} active={selected?.id === a.id} label={a.name} />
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

        {activities.length > 0 && (
          <ResultsBar count={`${shown.length} ${shown.length === 1 ? "activity" : "activities"} in Naawan`} />
        )}

        {activities.length === 0 ? (
          <EmptyState icon={Sparkles} title="No activities yet" description="Activities appear here as soon as a destination in Naawan offers them." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {shown.map((activity) => (
              // The whole card opens the tourist spots offering this activity (Revision Report v4 §2)
              <Link key={activity.id} href={`/activities/${activity.slug}`} aria-label={activity.name}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                  {activity.cardImage && (
                    <Image src={activity.cardImage} alt={activity.name} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-bold leading-tight text-stone-900 group-hover:text-emerald-700">{activity.name}</h3>
                  {activity.description && <p className="mt-1.5 text-sm text-stone-500 line-clamp-2">{activity.description}</p>}
                  <div className="mt-auto pt-4 text-sm">
                    <p className="font-semibold text-emerald-700">{activity.spotCount} Tourist Spot{activity.spotCount !== 1 ? "s" : ""}</p>
                    <p className="text-stone-600 line-clamp-1">
                      {activity.spotNames.slice(0, 3).join(", ")}
                      {activity.spotCount > 3 && ` +${activity.spotCount - 3} more`}
                    </p>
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

function FilterPill({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} scroll={false} aria-current={active ? "page" : undefined}
      className={cn("shrink-0 inline-flex items-center rounded-full px-5 py-2 text-sm font-semibold shadow-sm transition-colors",
        active ? "bg-emerald-800 text-white" : "bg-white text-stone-800 hover:text-emerald-700")}>
      {label}
    </Link>
  )
}
