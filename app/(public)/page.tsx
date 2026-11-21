import Link from "next/link"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { ArrowRight, ChevronDown, Map as MapIcon, MapPin, Star, Users } from "lucide-react"
import { DestinationCard } from "@/components/shared/destination-card"
import { HomeSearch } from "@/components/features/home/home-search"
import { TourismFeedbackButton } from "@/components/features/home/tourism-feedback-modal"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getAdminDashboardMetrics } from "@/lib/services/reports.service"
import { formatNumber } from "@/lib/utils/format"
import type { TouristSpotCard } from "@/types"

type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]

export const dynamic = "force-dynamic"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })

const toCard = (s: SpotListItem): TouristSpotCard => ({
  id: s.id, name: s.name, slug: s.slug, shortDesc: s.shortDesc, coverImage: s.coverImage, address: s.address, barangay: s.barangay,
  entryFee: (s as { adultFee?: number | null }).adultFee ?? (s as { entryFee?: number | null }).entryFee ?? null,
  rating: s.rating, reviewCount: s.reviewCount, visitCount: s.visitCount, status: s.status as TouristSpotCard["status"],
  category: s.category ? { id: s.category.id, name: s.category.name, icon: s.category.icon, color: s.category.color } : null,
})

/**
 * The homepage (#244, the final approved design): the Naawan sunset full screen with a small search at
 * the top left, "Plan your Naawan trip", Plan My Itinerary (opens the Itinerary page's pop-up), the
 * tourism numbers from the records, and Naawan Tourism Feedback at the bottom right; scrolling snaps to
 * the Tourist Spots screen. The old Featured, steps, Explore and Share Your Feedback sections are gone.
 */
export default async function HomePage() {
  const [spotsResult, metricsResult] = await Promise.allSettled([
    getPublishedSpots({ pageSize: 100, page: 1, sort: "visits" }),
    getAdminDashboardMetrics(),
  ])
  const spots = spotsResult.status === "fulfilled" ? spotsResult.value.spots : []
  const metrics = metricsResult.status === "fulfilled" ? metricsResult.value : null
  // Real numbers only; an empty value shows a dash rather than an invented figure
  const stats = [
    { icon: MapPin, value: metrics ? formatNumber(metrics.activeSpots) : "—", label: "Destinations" },
    { icon: Users, value: metrics && metrics.totalHeadcount > 0 ? formatNumber(metrics.totalHeadcount) : "—", label: "Total Visitors" },
    { icon: MapIcon, value: metrics ? formatNumber(metrics.totalItineraries) : "—", label: "Itineraries Made" },
    { icon: Star, value: metrics && metrics.avgRating > 0 ? metrics.avgRating.toFixed(1) : "—", label: "Avg. Rating" },
  ]
  const searchable = spots.map((s) => ({ name: s.name, slug: s.slug, category: s.category?.name ?? null, barangay: s.barangay }))

  return (
    <>
      {/* Full-screen sections snap into place on larger screens; phones scroll normally (#244 §11) */}
      <style>{`@media (min-width: 768px) and (min-height: 640px) { html { scroll-snap-type: y proximity; } }
        @media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }`}</style>

      <section aria-label="Plan your Naawan trip" className="relative flex min-h-[100svh] snap-start flex-col overflow-hidden text-white">
        <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" quality={85} className="-z-10 object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/45 via-black/15 to-black/40" />

        <div className="mx-auto w-full max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
          <HomeSearch spots={searchable} />
        </div>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-8 text-center [text-shadow:0_2px_14px_rgba(0,0,0,.35)]">
          <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.35em] text-white/90 sm:text-sm">
            <span aria-hidden className="hidden h-px w-14 bg-emerald-400 sm:block" />Plan · Explore · Experience<span aria-hidden className="hidden h-px w-14 bg-emerald-400 sm:block" />
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-6xl lg:text-7xl">
            Plan your <span className={`${script.className} text-emerald-400`}>Naawan</span> trip
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/95 sm:text-xl">Pick a ready-made itinerary or choose your own tourist spots — we&apos;ll handle the route, schedule, and costs.</p>
          {/* Goes to the Itinerary page, which opens its Plan My Itinerary pop-up (#244 §3) */}
          <Link href="/itinerary?plan=open" className="mt-8 inline-flex items-center rounded-xl bg-emerald-600 px-9 py-3.5 text-lg font-semibold text-white shadow-xl shadow-black/25 transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 [text-shadow:none]">
            Plan My Itinerary
          </Link>

          <dl aria-label="Naawan in numbers" className="mt-10 grid w-full max-w-4xl grid-cols-2 gap-y-4 rounded-2xl border border-white/35 bg-white/10 px-4 py-4 shadow-lg backdrop-blur-md sm:grid-cols-4 sm:divide-x sm:divide-white/30 [text-shadow:none]">
            {stats.map(({ icon: Icon, value, label }) => (
              <div key={label} role="group" aria-label={label} className="flex items-center justify-center gap-3 px-2">
                <Icon aria-hidden className="h-7 w-7 shrink-0 text-white/90" strokeWidth={1.6} />
                <div className="text-left">
                  <dd className="text-2xl font-bold leading-none text-emerald-300 sm:text-3xl">{value}</dd>
                  <dt className="mt-1 text-xs font-medium text-white sm:text-sm">{label}</dt>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto flex w-full max-w-7xl items-end justify-between px-4 pb-6 sm:px-6 lg:px-8">
          <span className="hidden sm:block sm:w-56" />
          <a href="#tourist-spots" aria-label="Scroll to Tourist Spots" className="rounded-full p-2 text-white/90 hover:text-white motion-safe:animate-bounce">
            <ChevronDown className="h-8 w-8" />
          </a>
          <TourismFeedbackButton />
        </div>
      </section>

      {/* The next full screen: Tourist Spots, most visited first */}
      <section id="tourist-spots" aria-label="Tourist Spots" className="flex min-h-[100svh] snap-start scroll-mt-16 flex-col justify-center bg-[#f2f8f1] py-20">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">Tourist <span className="text-emerald-600">Spots</span></h2>
              <p className="mt-1.5 max-w-xl text-stone-600">The most visited places in Naawan — from cool springs and waterfalls to beaches and viewpoints.</p>
            </div>
            <Link href="/destinations" className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm hover:border-emerald-400">
              View All Tourist Spots<ArrowRight className="h-4 w-4 text-emerald-700" />
            </Link>
          </div>
          {spots.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {spots.slice(0, 8).map((s) => <DestinationCard key={s.id} spot={toCard(s)} />)}
            </div>
          ) : (
            <p className="py-16 text-center text-stone-500">Destinations coming soon.</p>
          )}
        </div>
      </section>
    </>
  )
}
