import Link from "next/link"
import Image from "next/image"
import {
  ChevronDown,
  MapPin,
  Search,
  Star,
  Users,
  Route,
  CalendarDays,
  QrCode,
  UtensilsCrossed,
  Hotel,
  Compass,
  ArrowRight,
  Sparkles,
  Map as MapIcon,
  Heart,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DestinationCard } from "@/components/shared/destination-card"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getAdminDashboardMetrics } from "@/lib/services/reports.service"
import { getDiningEstablishments } from "@/lib/services/dining.service"
import { getPublishedAccommodations } from "@/lib/services/accommodations.service"
import { getPublicActivitiesWithSpots } from "@/lib/services/activity-offerings.service"
import type { TouristSpotCard } from "@/types"

type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]

export const dynamic = "force-dynamic"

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
  const [spotsResult, metricsResult, diningResult, stayResult, activitiesResult] = await Promise.allSettled([
    getPublishedSpots({ pageSize: 12, page: 1, sort: "featured" }),
    getAdminDashboardMetrics(),
    getDiningEstablishments({ availability: "AVAILABLE", pageSize: 3 }),
    getPublishedAccommodations({ pageSize: 3 }),
    getPublicActivitiesWithSpots(),
  ])
  const ok = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null)

  const rawSpots =
    spotsResult.status === "fulfilled" ? spotsResult.value.spots : []

  const metrics =
    metricsResult.status === "fulfilled" ? metricsResult.value : null

  // Map DB spots to TouristSpotCard type
  const featuredSpots: TouristSpotCard[] = rawSpots.slice(0, 4).map((s: SpotListItem) => ({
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
    isCertified: s.isCertified,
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

  const firstCover = (items: { coverImage?: string | null }[] | undefined) => items?.find((i) => i.coverImage)?.coverImage ?? null
  const EXPLORE: { href: string; label: string; text: string; icon: LucideIcon; image: string | null }[] = [
    { href: "/dining", label: "Dining", text: "Local flavors & great food", icon: UtensilsCrossed, image: firstCover(ok(diningResult)?.establishments) },
    { href: "/accommodations", label: "Stay", text: "Relaxing stays for every traveler", icon: Hotel, image: firstCover(ok(stayResult)?.accommodations) },
    { href: "/activities", label: "Activities", text: "Fun activities & experiences", icon: Sparkles, image: ok(activitiesResult)?.find((a) => a.cardImage)?.cardImage ?? null },
    { href: "/map", label: "Map", text: "Explore with the interactive map", icon: MapIcon, image: rawSpots.find((sp) => sp.coverImage && sp !== rawSpots[0])?.coverImage ?? null },
    { href: "/itinerary", label: "Itinerary", text: "Plan your perfect trip", icon: Compass, image: "/naawan-cover.jpg" },
  ]
  // No two Explore cards share a photo: a repeat falls back to another destination's cover.
  const used = new Set<string>()
  const spare = rawSpots.map((sp) => sp.coverImage).filter((u): u is string => !!u)
  for (const e of EXPLORE) {
    if (!e.image || used.has(e.image)) e.image = spare.find((u) => !used.has(u)) ?? e.image
    if (e.image) used.add(e.image)
  }
  // Closing-banner photos: one destination per kind of place, when available
  const polaroids = [["Beaches", /beach/i], ["Waterfalls", /nature|water/i], ["Mountains", /mountain/i]].flatMap(([label, re]) => {
    const spot = rawSpots.find((sp) => sp.coverImage && (re as RegExp).test(sp.category?.name ?? ""))
    return spot ? [{ label: label as string, image: spot.coverImage! }] : []
  })

  const HERO_QUICK_LINKS = [
    { href: "/destinations", label: "Destinations", icon: MapPin },
    { href: "/dining", label: "Dining", icon: UtensilsCrossed },
    { href: "/accommodations", label: "Stays", icon: Hotel },
    { href: "/itinerary", label: "Itinerary", icon: Compass },
  ]

  return (
    <>
      {/* The cover photo is pinned to the viewport (not just the hero) so it
          stays in place behind the Hero, Stats Strip, and Featured
          Destinations while their content scrolls over it — true `fixed`
          positioning rather than the `background-attachment: fixed` CSS
          property, which most mobile browsers silently ignore. */}
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center"
        style={{ backgroundImage: "url('/naawan-cover.jpg')" }}
      />

      {/* Hero — the cover photo's own hex-icon/"NAAWAN IS HOME" graphic is
          the hero's visual centerpiece, so unlike the old design this adds
          no competing badge/headline/overlay on top of it. */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        <div className="relative z-10 w-full mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center py-24">
          {/* Visually hidden — the cover photo's own "Naawan Is Home" graphic
              is the visible heading, but the page still needs a real <h1>
              for accessibility and SEO. */}
          <h1 className="sr-only">LakbayNaawan — Discover the Hidden Paradise of Naawan</h1>

          {/* Search bar — plain GET form to /search so it works without
              client JS; an empty query is redirected to /destinations by
              the search page itself. */}
          <form action="/search" method="GET" className="mt-56 sm:mt-64 mx-auto max-w-xl px-0">
            <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-2xl">
              <Search className="ml-2 h-5 w-5 shrink-0 text-stone-400" />
              <input
                type="text"
                name="q"
                placeholder="Where do you want to go?"
                className="flex-1 min-w-0 bg-transparent py-2 text-stone-800 placeholder:text-stone-400 outline-none text-base"
              />
              <Button
                type="submit"
                className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 sm:px-7 text-base font-semibold h-11"
              >
                Explore
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          </form>

          {/* Quick links */}
          <div className="mt-8 flex flex-wrap justify-center gap-6 sm:gap-10">
            {HERO_QUICK_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-1.5 text-white hover:text-emerald-300 transition-colors"
              >
                <Icon className="h-6 w-6" />
                <span className="text-sm sm:text-base font-medium">{label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="h-6 w-6 text-white/50" />
        </div>
      </section>

      <div className="relative bg-stone-50">
        {/* Statistics — one floating card over the hero's bottom edge (Revision Report v2 §9.5) */}
        <section aria-label="Naawan in numbers" className="relative -mt-16 sm:-mt-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl rounded-3xl border border-stone-100 bg-white px-4 py-6 sm:py-8 shadow-xl">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:divide-x sm:divide-stone-100">
              {STATS.map(({ value, label, icon: Icon }) => (
                <div key={label} className="flex flex-col items-center text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50"><Icon className="h-5 w-5 text-emerald-600" /></span>
                  <dd className="mt-2 text-3xl sm:text-4xl font-bold text-emerald-700">{value}</dd>
                  <dt className="mt-1 text-sm text-stone-500 font-medium">{label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Featured Destinations */}
        <section aria-label="Featured Destinations" className="py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 sm:mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <Badge variant="outline" className="mb-2 rounded-full border-emerald-200 text-emerald-700 bg-emerald-50">Featured</Badge>
                <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Featured <span className="text-emerald-600">Destinations</span></h2>
                <p className="mt-2 text-stone-600 max-w-xl">From hidden coves to cultural landmarks — Naawan has something for every kind of traveler.</p>
              </div>
              <Button asChild variant="outline" className="rounded-full border-stone-300 bg-white hover:border-emerald-500 hover:text-emerald-700">
                <Link href="/destinations">View All Destinations<ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
            </div>

            {featuredSpots.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {featuredSpots.map((spot: TouristSpotCard) => <DestinationCard key={spot.id} spot={spot} />)}
              </div>
            ) : (
              <div className="text-center py-16 text-stone-400">
                <MapPin className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium">Destinations coming soon</p>
                <p className="text-sm mt-1">Check back after destinations are published.</p>
              </div>
            )}
          </div>
        </section>

        {/* Plan Your Visit in 3 Simple Steps */}
        <section id="how-it-works" aria-label="Plan Your Visit in 3 Simple Steps" className="pb-12 sm:pb-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Plan Your Visit in <span className="text-emerald-600">3 Simple Steps</span></h2>
              <p className="mt-2 text-stone-600">LakbayNaawan makes trip planning effortless — from discovery to check-in.</p>
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6">
              {HOW_IT_WORKS.map(({ step, icon: Icon, title, desc }, i) => (
                <li key={step} className="relative rounded-2xl border border-stone-100 bg-white px-6 pb-6 pt-10 text-center shadow-sm">
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white ring-4 ring-stone-50">{step}</span>
                  {i < HOW_IT_WORKS.length - 1 && <span aria-hidden className="absolute top-1/2 -right-5 hidden sm:block w-4 border-t-2 border-dashed border-emerald-300" />}
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50"><Icon className="h-7 w-7 text-emerald-600" /></span>
                  <h3 className="mt-4 text-lg font-semibold text-stone-900">{title}</h3>
                  <p className="mt-1.5 text-sm text-stone-500 leading-relaxed">{desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Explore Naawan */}
        <section aria-label="Explore Naawan" className="pb-12 sm:pb-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Explore <span className="text-emerald-600">Naawan</span></h2>
            <p className="mt-2 mb-6 text-stone-600">Discover more of what Naawan has to offer.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {EXPLORE.map(({ href, label, text, icon: Icon, image }) => (
                <Link key={href} href={href} className="group overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-sm hover:shadow-md transition-all">
                  <div className="relative h-28 bg-emerald-50">
                    {image && <Image src={image} alt="" fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover group-hover:scale-105 transition-transform duration-300" />}
                  </div>
                  <div className="flex items-center gap-3 p-3">
                    <Icon className="h-6 w-6 shrink-0 text-emerald-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-stone-900">{label}</span>
                      <span className="block text-xs text-stone-500 truncate">{text}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-emerald-600 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Closing banner */}
        <section aria-label="Discover the Beauty of Naawan" className="pb-12 sm:pb-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-emerald-950">
              <Image src="/naawan-cover.jpg" alt="" fill sizes="100vw" className="object-cover opacity-40" />
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-950 via-emerald-950/80 to-transparent" />
              <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-8 items-center p-6 sm:p-10">
                <div>
                  <p className="text-lg text-emerald-200">Discover the Beauty of</p>
                  <h2 className="text-3xl sm:text-4xl font-bold text-white">Naawan, Misamis Oriental</h2>
                  <p className="mt-3 text-white/80 max-w-md">From pristine beaches and majestic mountains to rich culture and warm local communities — Naawan is home to unforgettable experiences.</p>
                  <Button asChild size="lg" className="mt-6 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white">
                    <Link href="/destinations">Start Exploring<ArrowRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
                </div>
                {polaroids.length > 0 && (
                  <div className="hidden sm:flex justify-center gap-3 lg:justify-end">
                    {polaroids.map((p, i) => (
                      <figure key={p.label} className={`w-40 rounded-md bg-white p-2 pb-3 shadow-xl ${["-rotate-6", "rotate-2", "rotate-6"][i]}`}>
                        <div className="relative h-32 w-full overflow-hidden rounded-sm bg-stone-100">
                          <Image src={p.image} alt={p.label} fill sizes="160px" className="object-cover" />
                        </div>
                        <figcaption className="mt-2 text-center text-sm font-semibold italic text-stone-700">{p.label}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <p className="mt-8 flex flex-col items-center gap-2 text-center text-lg text-stone-700">
              &ldquo;A Simple Town with Extraordinary Destinations&rdquo;
              <Heart className="h-5 w-5 text-emerald-600" />
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
