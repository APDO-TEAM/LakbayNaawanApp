import Link from "next/link"
import {
  ChevronDown,
  MapPin,
  Search,
  Star,
  Users,
  Route,
  CalendarDays,
  QrCode,
  Waves,
  Landmark,
  TreePine,
  Leaf,
  CheckCircle,
  ArrowRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DestinationCard } from "@/components/shared/destination-card"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getAdminDashboardMetrics } from "@/lib/services/reports.service"
import type { TouristSpotCard } from "@/types"

type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]

export const revalidate = 300 // revalidate every 5 minutes

const CIRCUITS = [
  {
    id: "coastal",
    name: "Coastal Escape",
    tagline: "Sun, sand, and sea along Naawan's coastline",
    stops: 4,
    bgColor: "bg-sky-50",
    borderColor: "border-sky-500",
    textColor: "text-sky-700",
    icon: Waves,
  },
  {
    id: "heritage",
    name: "Heritage Trail",
    tagline: "Journey through centuries of Naawan's history and faith",
    stops: 3,
    bgColor: "bg-amber-50",
    borderColor: "border-amber-500",
    textColor: "text-amber-700",
    icon: Landmark,
  },
  {
    id: "eco",
    name: "Eco Adventure",
    tagline: "Immerse yourself in Naawan's natural wilderness",
    stops: 5,
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-500",
    textColor: "text-emerald-700",
    icon: TreePine,
  },
]

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: MapPin,
    title: "Search & Browse",
    desc: "Discover destinations across Naawan — from hidden coves to cultural landmarks.",
  },
  {
    step: "02",
    icon: CalendarDays,
    title: "Build Your Itinerary",
    desc: "Create a personalized day-by-day travel plan with our intuitive itinerary builder.",
  },
  {
    step: "03",
    icon: QrCode,
    title: "Scan & Explore",
    desc: "Check in at each destination with our smart QR system and track your journey.",
  },
]

function formatStat(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K+`
  if (n === 0) return "—"
  return String(n)
}

export default async function HomePage() {
  // Fetch real data in parallel — gracefully degrade on error
  const [spotsResult, metricsResult] = await Promise.allSettled([
    getPublishedSpots({ pageSize: 6, page: 1 }),
    getAdminDashboardMetrics(),
  ])

  const rawSpots =
    spotsResult.status === "fulfilled" ? spotsResult.value.spots : []

  const metrics =
    metricsResult.status === "fulfilled" ? metricsResult.value : null

  // Map DB spots to TouristSpotCard type
  const featuredSpots: TouristSpotCard[] = rawSpots.slice(0, 3).map((s: SpotListItem) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    shortDesc: s.shortDesc,
    coverImage: s.coverImage,
    address: s.address,
    barangay: s.barangay,
    entryFee: (s as { adultFee?: number | null; entryFee?: number | null }).adultFee
      ?? (s as { entryFee?: number | null }).entryFee
      ?? null,
    rating: s.rating,
    reviewCount: s.reviewCount,
    visitCount: s.visitCount,
    status: s.status as TouristSpotCard["status"],
    category: s.category
      ? { id: s.category.id, name: s.category.name, icon: s.category.icon, color: s.category.color }
      : null,
  }))

  const STATS = [
    {
      value: metrics ? formatStat(metrics.activeSpots) : "—",
      label: "Destinations",
      icon: MapPin,
    },
    {
      value: metrics ? formatStat(metrics.totalHeadcount) : "—",
      label: "Total Visitors",
      icon: Users,
    },
    {
      value: metrics ? formatStat(metrics.totalItineraries) : "—",
      label: "Itineraries Made",
      icon: Route,
    },
    {
      value: metrics
        ? metrics.avgRating > 0
          ? metrics.avgRating.toFixed(1)
          : "—"
        : "—",
      label: "Avg. Rating",
      icon: Star,
    },
  ]

  const destinationCount = metrics?.activeSpots ?? rawSpots.length

  return (
    <>
      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/naawan-cover.png')" }}
        />
        <div className="absolute inset-0 bg-black/50" />

        <div className="relative z-10 w-full mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center py-24">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm sm:text-base text-white/90 backdrop-blur-sm mb-6 sm:mb-8 font-medium">
            <Leaf className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400 shrink-0" />
            Official Naawan Tourism Platform
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-8xl font-bold text-white leading-tight tracking-tight">
            Discover the Hidden
            <br className="hidden sm:block" />
            {" "}<span className="text-emerald-400">Paradise of Naawan</span>
          </h1>

          <p className="mt-5 sm:mt-7 text-lg sm:text-xl text-white/80 max-w-xl mx-auto leading-relaxed px-2">
            Explore pristine beaches, lush mountains, and rich cultural heritage
            in Misamis Oriental&apos;s best-kept secret.
          </p>

          {/* Search bar */}
          <div className="mt-8 mx-auto max-w-xl px-0">
            <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-2xl">
              <Search className="ml-2 h-5 w-5 shrink-0 text-stone-400" />
              <input
                type="text"
                placeholder="Search destinations..."
                className="flex-1 min-w-0 bg-transparent py-2 text-stone-800 placeholder:text-stone-400 outline-none text-base"
              />
              <Button className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 sm:px-7 text-base font-semibold h-11">
                Explore
              </Button>
            </div>
          </div>

          {/* Trust badges */}
          <div className="mt-7 flex flex-wrap justify-center gap-4 sm:gap-6 text-sm sm:text-base text-white/80 font-medium">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
              {destinationCount > 0 ? `${destinationCount}+ Destinations` : "Destinations"}
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
              Official Tourism Partner
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
              QR Smart Check-in
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="h-6 w-6 text-white/50" />
        </div>
      </section>

      {/* Stats Strip */}
      <section className="bg-white border-y border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8">
            {STATS.map(({ value, label, icon: Icon }) => (
              <div key={label} className="flex flex-col items-center text-center">
                <Icon className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 mb-2" />
                <span className="text-3xl sm:text-5xl font-bold text-emerald-600">{value}</span>
                <span className="mt-1.5 text-sm sm:text-base text-stone-600 font-medium">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Destinations */}
      <section className="bg-white py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12">
            <Badge variant="outline" className="mb-3 rounded-full border-emerald-200 text-emerald-700 bg-emerald-50">
              Featured
            </Badge>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight">
              Featured Destinations
            </h2>
            <p className="mt-3 text-stone-600 max-w-xl mx-auto text-base sm:text-lg">
              From hidden coves to cultural landmarks — Naawan has something for every kind of traveler.
            </p>
          </div>

          {featuredSpots.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {featuredSpots.map((spot: TouristSpotCard) => (
                <DestinationCard key={spot.id} spot={spot} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16 text-stone-400">
              <MapPin className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">Destinations coming soon</p>
              <p className="text-sm mt-1">Check back after destinations are published.</p>
            </div>
          )}

          <div className="mt-8 sm:mt-10 text-center">
            <Button asChild variant="outline" className="rounded-xl border-stone-300 hover:border-emerald-500 hover:text-emerald-600 w-full sm:w-auto">
              <Link href="/destinations">
                View All Destinations
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Tourism Circuits */}
      <section className="bg-stone-50 py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12">
            <Badge variant="outline" className="mb-3 rounded-full border-sky-200 text-sky-700 bg-sky-50">
              Curated Routes
            </Badge>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight">
              Explore Our Tourism Circuits
            </h2>
            <p className="mt-3 text-stone-600 max-w-xl mx-auto text-base sm:text-lg">
              Curated themed routes to make the most of your time in Naawan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            {CIRCUITS.map(({ id, name, tagline, stops, bgColor, borderColor, textColor, icon: Icon }) => (
              <div
                key={id}
                className={`${bgColor} rounded-2xl p-5 sm:p-6 border-l-4 ${borderColor} hover:shadow-md transition-shadow duration-200`}
              >
                <div className={`inline-flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl mb-3 sm:mb-4 ${bgColor}`}>
                  <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${textColor}`} />
                </div>
                <h3 className={`text-base sm:text-lg font-bold ${textColor} mb-2`}>{name}</h3>
                <p className="text-sm text-stone-600 mb-4 leading-relaxed">{tagline}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-stone-500">{stops} stops</span>
                  <Link
                    href={`/circuits#${id}`}
                    className={`text-sm font-medium ${textColor} flex items-center gap-1`}
                  >
                    Explore <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-stone-900 tracking-tight">
              Plan Your Visit in 3 Simple Steps
            </h2>
            <p className="mt-3 text-stone-600 max-w-xl mx-auto text-base sm:text-lg">
              LakbayNaawan makes trip planning effortless — from discovery to check-in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {HOW_IT_WORKS.map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="flex flex-col items-center text-center">
                <div className="relative mb-5">
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-stone-100">
                    <Icon className="h-7 w-7 sm:h-8 sm:w-8 text-emerald-600" />
                  </div>
                  <span className="absolute -top-2 -right-2 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                    {step}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-stone-900 mb-2">{title}</h3>
                <p className="text-sm text-stone-500 leading-relaxed max-w-xs">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Itinerary CTA */}
      <section className="bg-emerald-950 py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 items-center">
            <div>
              <Badge className="mb-4 sm:mb-6 rounded-full bg-emerald-800 text-emerald-200 border-0">
                Itinerary Builder
              </Badge>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-tight">
                Plan Your Perfect Naawan Adventure
              </h2>
              <p className="mt-4 text-emerald-200/80 leading-relaxed text-base sm:text-lg">
                Use our smart itinerary builder to craft a day-by-day travel plan tailored to
                your interests. Add destinations, set time slots, and share your plan with friends.
              </p>
              <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3">
                <Button
                  asChild
                  size="lg"
                  className="rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 w-full sm:w-auto"
                >
                  <Link href="/itinerary">
                    Start Planning
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-xl border-white/30 text-white hover:bg-white/10 w-full sm:w-auto"
                >
                  <Link href="/destinations">Browse Destinations</Link>
                </Button>
              </div>
            </div>

            <div className="bg-white/10 rounded-2xl p-4 sm:p-6 border border-white/10 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-4 sm:mb-5">
                <h3 className="text-white font-semibold text-sm sm:text-base">My Naawan 2-Day Trip</h3>
                <Badge className="bg-emerald-700 text-emerald-100 border-0 text-xs">Draft</Badge>
              </div>

              <div className="space-y-3 sm:space-y-4">
                <div>
                  <p className="text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
                    Day 1 — Coastal &amp; Heritage
                  </p>
                  <div className="space-y-2">
                    {[
                      { time: "9:00 AM", name: "Naawan White Beach", tag: "Beach" },
                      { time: "2:00 PM", name: "Naawan Heritage Church", tag: "Heritage" },
                    ].map(({ time, name, tag }: { time: string; name: string; tag: string }) => (
                      <div
                        key={name}
                        className="flex items-center gap-2 sm:gap-3 rounded-xl bg-white/5 px-3 sm:px-4 py-2.5 sm:py-3 border border-white/10"
                      >
                        <span className="text-xs text-emerald-400 w-14 sm:w-16 shrink-0">{time}</span>
                        <span className="text-xs sm:text-sm text-white flex-1 truncate">{name}</span>
                        <span className="text-xs text-white/50 shrink-0 hidden sm:inline">{tag}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
                    Day 2 — Nature &amp; Adventure
                  </p>
                  <div className="flex items-center gap-2 sm:gap-3 rounded-xl bg-white/5 px-3 sm:px-4 py-2.5 sm:py-3 border border-white/10">
                    <span className="text-xs text-emerald-400 w-14 sm:w-16 shrink-0">7:00 AM</span>
                    <span className="text-xs sm:text-sm text-white flex-1 truncate">Mount Naawan Trail</span>
                    <span className="text-xs text-white/50 shrink-0 hidden sm:inline">Mountain</span>
                  </div>
                </div>
              </div>

              <Button
                asChild
                className="w-full mt-4 sm:mt-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Link href="/itinerary">Build Your Itinerary</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
