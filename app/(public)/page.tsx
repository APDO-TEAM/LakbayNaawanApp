import Link from "next/link"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { ArrowRight, ChevronDown, Map as MapIcon, MapPin, Sparkles, Star, Users } from "lucide-react"
import { HomeSearch } from "@/components/features/home/home-search"
import { TourismFeedbackButton } from "@/components/features/home/tourism-feedback-modal"
import { ScrollToItinerary } from "@/components/features/home/scroll-to-itinerary"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getAdminDashboardMetrics } from "@/lib/services/reports.service"
import { formatNumber } from "@/lib/utils/format"

export const dynamic = "force-dynamic"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })

/**
 * The homepage (#244, #264): one full screen — the Naawan sunset with a small search at the top left,
 * "Plan your Naawan trip", Plan My Itinerary (opens the Itinerary page's pop-up), the tourism numbers
 * from the records, and Naawan Tourism Feedback at the bottom right. Nothing below it: scrolling down
 * opens the Itinerary page.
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
      <section aria-label="Plan your Naawan trip" className="relative flex min-h-[100svh] flex-col overflow-hidden text-white">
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
          <Link href="/itinerary?plan=open" className="mt-8 inline-flex items-center gap-3 rounded-2xl bg-[#0b7a4b] px-8 py-4 text-lg font-bold text-white shadow-xl shadow-black/25 transition hover:bg-[#096a41] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 [text-shadow:none] sm:px-10">
            <Sparkles aria-hidden className="h-5 w-5" />Plan My Itinerary<ArrowRight aria-hidden className="h-5 w-5" />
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
          <Link href="/itinerary" aria-label="Go to Itinerary" className="rounded-full p-2 text-white/90 hover:text-white motion-safe:animate-bounce">
            <ChevronDown className="h-8 w-8" />
          </Link>
          <TourismFeedbackButton />
        </div>
      </section>

    </>
  )
}
