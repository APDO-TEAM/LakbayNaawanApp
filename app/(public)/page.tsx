import Link from "next/link"
import { ChevronDown, Map as MapIcon, MapPin, Star, Users } from "lucide-react"
import { PLAN_BUTTON_CLASS, PlanButtonLabel, PlanHero } from "@/components/features/home/plan-hero"
import { HomeSearch } from "@/components/features/home/home-search"
import { TourismFeedbackButton } from "@/components/features/home/tourism-feedback-modal"
import { ScrollToItinerary } from "@/components/features/home/scroll-to-itinerary"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getAdminDashboardMetrics } from "@/lib/services/reports.service"
import { formatNumber } from "@/lib/utils/format"

export const dynamic = "force-dynamic"

/**
 * The homepage (#244, #264, #272): one full screen — the Naawan sunset with a small search at the top left,
 * "Plan your Naawan trip", Plan My Itinerary (opens the Itinerary page's pop-up), the tourism numbers
 * from the records, and Naawan Tourism Feedback at the bottom right. Nothing below it: scrolling down
 * opens the Itinerary page. The hero itself is shared with the Itinerary page (PlanHero).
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
      <ScrollToItinerary />
      <PlanHero overlayNav
        top={<div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8"><HomeSearch spots={searchable} /></div>}
        // Goes to the Itinerary page, which opens its Plan My Itinerary pop-up (#244 §3)
        action={<Link href="/itinerary?plan=open" className={PLAN_BUTTON_CLASS}><PlanButtonLabel /></Link>}
        bottom={
          <div className="flex flex-col items-center px-4 pt-2 sm:px-0">
            <dl aria-label="Naawan in numbers" className="grid w-full max-w-4xl sm:w-[calc(100%-3rem)] grid-cols-2 gap-y-4 rounded-2xl border border-white/35 bg-white/10 px-4 py-4 shadow-lg backdrop-blur-md sm:grid-cols-4 sm:divide-x sm:divide-white/30">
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
            <div className="relative mx-auto flex w-full max-w-7xl items-end justify-between pb-6 pt-3 sm:px-6 lg:px-8">
              <span className="hidden sm:block sm:w-56" />
              <Link href="/itinerary" aria-label="Go to Itinerary" className="rounded-full p-2 text-white/90 hover:text-white motion-safe:animate-bounce">
                <ChevronDown className="h-8 w-8" />
              </Link>
              <TourismFeedbackButton />
            </div>
          </div>
        } />
    </>
  )
}
