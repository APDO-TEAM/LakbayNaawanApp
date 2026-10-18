import Link from "next/link"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { PalmFrond, BroadLeaf, SoftWaves, TornEdge } from "@/components/features/home/decor"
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
  Map as MapIcon,
  Utensils,
  BedDouble,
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

// Hand-lettered "Naawan is Home" in the closing banner (concept, v2 §9.5)
const script = Dancing_Script({ subsets: ["latin"], weight: ["600", "700"] })

/** Running figure for Activities (lucide has none). */
function RunnerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <circle cx="14.5" cy="4" r="2" fill="currentColor" stroke="none" />
      <path d="M8 21l3.5-5.5 2.5 2V22" /><path d="M11.5 15.5l1.5-5 3.5 2.5 3-1" /><path d="M13 10.5l-3-1-3 2.5" /><path d="M10 13l-4 1" />
    </svg>
  )
}

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: "map",
    title: "Search & Browse",
    desc: "Discover destinations across Naawan — from hidden coves to cultural landmarks.",
  },
  {
    step: "02",
    icon: "calendar",
    title: "Build Your Itinerary",
    desc: "Create a personalized day-by-day travel plan with our intuitive itinerary builder.",
  },
  {
    step: "03",
    icon: "qr",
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
  const EXPLORE: { href: string; label: string; text: string; icon: LucideIcon | typeof RunnerIcon; tone: string; image: string | null }[] = [
    { href: "/dining", label: "Dining", text: "Local flavors & great food", icon: Utensils, tone: "text-orange-500", image: firstCover(ok(diningResult)?.establishments) },
    { href: "/accommodations", label: "Stay", text: "Relaxing stays for every traveler", icon: BedDouble, tone: "text-violet-500", image: firstCover(ok(stayResult)?.accommodations) },
    { href: "/activities", label: "Activities", text: "Fun activities & experiences", icon: RunnerIcon, tone: "text-sky-600", image: ok(activitiesResult)?.find((a) => a.cardImage)?.cardImage ?? null },
    { href: "/map", label: "Map", text: "Explore with interactive map", icon: MapIcon, tone: "text-amber-500", image: rawSpots.find((sp) => sp.coverImage && sp !== rawSpots[0])?.coverImage ?? null },
    { href: "/itinerary", label: "Itinerary", text: "Plan your perfect trip", icon: CalendarDays, tone: "text-rose-500", image: "/naawan-cover.jpg" },
  ]
  // No two Explore cards share a photo: a repeat falls back to another destination's cover.
  const used = new Set<string>()
  const spare = rawSpots.map((sp) => sp.coverImage).filter((u): u is string => !!u)
  for (const e of EXPLORE) {
    if (!e.image || used.has(e.image)) e.image = spare.find((u) => !used.has(u)) ?? e.image
    if (e.image) used.add(e.image)
  }
  // Closing-banner photos: one destination per kind of place, when available
  // Waterfalls go by name (e.g. "… Falls", "… Spring"); the others by category.
  const polaroids = ([["Beaches", /beach/i, null], ["Waterfalls", /nature/i, /falls|spring/i], ["Mountains", /mountain/i, null]] as const).flatMap(([label, cat, name]) => {
    const byName = name ? rawSpots.find((sp) => sp.coverImage && name.test(sp.name)) : undefined
    const spot = byName ?? rawSpots.find((sp) => sp.coverImage && cat.test(sp.category?.name ?? ""))
    return spot ? [{ label, image: spot.coverImage! }] : []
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

      <div className="relative bg-[#f2f8f1]">
        {/* Background — soft mint waves and tropical leaves, as in the concept. Clipped in
            its own layer so the stats card can still overlap the hero above. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <SoftWaves className="absolute inset-x-0 top-[28rem] h-72 w-full" />
        <SoftWaves className="absolute inset-x-0 top-[72rem] h-80 w-full -scale-x-100" />
        <PalmFrond className="absolute -left-10 top-0 h-56 w-56 text-emerald-800/25 -rotate-12" />
        <PalmFrond flip className="absolute -right-8 top-2 h-52 w-52 text-emerald-800/25 rotate-12" />
        <BroadLeaf className="absolute -left-12 top-[26rem] h-60 w-48 text-emerald-700/15 rotate-[30deg]" />
        <PalmFrond flip className="absolute -right-16 top-[40rem] h-72 w-72 text-emerald-800/15" />
        <PalmFrond className="absolute -left-20 top-[62rem] h-80 w-80 text-emerald-800/20 rotate-6" />
        <BroadLeaf className="absolute -right-10 top-[80rem] h-64 w-52 text-emerald-700/15 -rotate-[25deg]" />
        <PalmFrond className="absolute -left-10 bottom-0 h-64 w-64 text-emerald-800/25" />
        <PalmFrond flip className="absolute -right-10 bottom-0 h-64 w-64 text-emerald-800/25" />
        </div>

        {/* Statistics — one floating card over the hero's bottom edge (Revision Report v2 §9.5) */}
        <section aria-label="Naawan in numbers" className="relative -mt-16 sm:-mt-20 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl rounded-[2rem] border border-white bg-[#fbfcf8]/95 px-4 py-6 sm:py-7 shadow-xl backdrop-blur-sm">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:divide-x sm:divide-stone-200/70">
              {STATS.map(({ value, label, icon: Icon }) => (
                <div key={label} className="flex flex-col items-center text-center">
                  <Icon className="h-7 w-7 text-emerald-600" strokeWidth={1.8} />
                  <dd className="mt-1.5 text-3xl sm:text-4xl font-bold text-emerald-700">{value}</dd>
                  <dt className="mt-0.5 text-sm text-stone-600 font-medium">{label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Featured Destinations */}
        <section aria-label="Featured Destinations" className="relative py-12 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <Badge variant="outline" className="mb-2 rounded-full border-emerald-300 text-emerald-700 bg-white">Featured</Badge>
                <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Featured <span className="text-emerald-600">Destinations</span></h2>
                <p className="mt-1.5 text-stone-600 max-w-xl">From hidden coves to cultural landmarks — Naawan has something for every kind of traveler.</p>
              </div>
              <Link href="/destinations" className="group inline-flex items-center gap-2">
                <span className="rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm group-hover:border-emerald-400">View All Destinations</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200 bg-white text-emerald-700 shadow-sm group-hover:bg-emerald-600 group-hover:text-white"><ArrowRight className="h-4 w-4" /></span>
              </Link>
            </div>

            {featuredSpots.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {featuredSpots.map((spot: TouristSpotCard) => <DestinationCard key={spot.id} spot={spot} cta="arrow" />)}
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
        <section id="how-it-works" aria-label="Plan Your Visit in 3 Simple Steps" className="relative pb-12 sm:pb-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Plan Your Visit in <span className="text-emerald-600">3 Simple Steps</span></h2>
              <p className="mt-2 text-stone-600">LakbayNaawan makes trip planning effortless — from discovery to check-in.</p>
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-10 sm:gap-8">
              {HOW_IT_WORKS.map(({ step, icon, title, desc }, i) => (
                <li key={step} className="relative rounded-2xl bg-white px-6 pb-6 pt-12 text-center shadow-md shadow-emerald-900/5">
                  {/* Number on a little arch above the card */}
                  <span className="absolute -top-6 left-1/2 -translate-x-1/2 flex h-12 w-20 items-start justify-center rounded-t-full border-2 border-b-0 border-emerald-600/70 bg-[#f2f8f1] pt-1.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">{step}</span>
                  </span>
                  {i < HOW_IT_WORKS.length - 1 && <span aria-hidden className="absolute top-1/2 -right-7 hidden sm:block w-6 border-t-[3px] border-dotted border-emerald-500" />}
                  <StepIllustration kind={icon} />
                  <h3 className="mt-4 text-lg font-bold text-stone-900">{title}</h3>
                  <p className="mt-1.5 text-sm text-stone-500 leading-relaxed">{desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Explore Naawan */}
        <section aria-label="Explore Naawan" className="relative pb-12 sm:pb-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">Explore <span className="text-emerald-600">Naawan</span></h2>
            <p className="mt-1.5 mb-6 text-stone-600">Discover more of what Naawan has to offer.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {EXPLORE.map(({ href, label, text, icon: Icon, tone, image }) => (
                <Link key={href} href={href} className="group overflow-hidden rounded-2xl bg-white shadow-md shadow-emerald-900/5 hover:shadow-lg transition-all">
                  <div className="relative h-28 bg-emerald-50">
                    {image && <Image src={image} alt="" fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover group-hover:scale-105 transition-transform duration-300" />}
                  </div>
                  <div className="flex items-center gap-3 p-3">
                    <Icon className={`h-8 w-8 shrink-0 ${tone}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-stone-900">{label}</span>
                      <span className="block text-xs text-stone-500 leading-snug">{text}</span>
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-emerald-600 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Closing banner — bright photo, torn-paper edge, polaroids */}
        <section aria-label="Discover the Beauty of Naawan" className="relative pb-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-sky-300 via-sky-100 to-cyan-100 shadow-lg">
              {/* Bright sky-and-sea backdrop, as in the concept; the photos are in the polaroids */}
              <SoftWaves className="absolute inset-x-0 bottom-0 h-40 w-full opacity-90 [&_path:first-child]:fill-cyan-300 [&_path:last-child]:fill-teal-300" />
              <PalmFrond className="absolute -left-6 -bottom-6 h-44 w-44 text-emerald-800/50" />
              <PalmFrond flip className="absolute right-[38%] -top-10 h-40 w-40 text-emerald-800/30 hidden lg:block" />
              <div className="absolute inset-0 bg-gradient-to-r from-white/80 via-white/30 to-transparent" />
              <div className="relative grid grid-cols-1 lg:grid-cols-[1.1fr_0.5fr_1fr] gap-6 items-center px-6 pt-8 pb-14 sm:px-10">
                <div>
                  <p className="text-xl text-stone-800">Discover the Beauty of</p>
                  <h2 className="text-3xl sm:text-4xl font-bold text-stone-900">Naawan, Misamis Oriental</h2>
                  <p className="mt-3 text-stone-700 max-w-md">From pristine beaches and majestic mountains to rich culture and warm local communities — Naawan is home to unforgettable experiences.</p>
                  <Button asChild size="lg" className="mt-6 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-6">
                    <Link href="/destinations">Start Exploring<ArrowRight className="ml-2 h-4 w-4" /></Link>
                  </Button>
                </div>
                <p className={`${script.className} hidden lg:block text-center text-5xl leading-tight text-white [text-shadow:0_2px_10px_rgba(8,70,60,.45)]`}>
                  Naawan<br /><span className="text-4xl">is</span><br />Home
                  <span className="mt-1 flex justify-center gap-1 text-amber-300"><Heart className="h-6 w-6" /><Heart className="h-6 w-6" /></span>
                </p>
                {polaroids.length > 0 && (
                  <div className="hidden sm:flex justify-center gap-2 lg:justify-end">
                    {polaroids.map((p, i) => (
                      <figure key={p.label} className={`w-36 xl:w-40 bg-white p-2 pb-1 shadow-xl ${["-rotate-6 translate-y-2", "rotate-1 -translate-y-2", "rotate-6 translate-y-3"][i]}`}>
                        <div className="relative h-32 w-full overflow-hidden bg-stone-100">
                          <Image src={p.image} alt={p.label} fill sizes="160px" className="object-cover" />
                        </div>
                        <figcaption className={`${script.className} py-1 text-center text-xl text-stone-800`}>{p.label}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
              </div>
              <TornEdge className="absolute inset-x-0 bottom-0 h-8 w-full text-[#f2f8f1]" />
            </div>
            <p className="relative mt-8 flex flex-col items-center gap-2 text-center text-lg text-stone-800">
              &ldquo;A Simple Town with Extraordinary Destinations&rdquo;
              <Heart className="h-5 w-5 text-stone-700" />
            </p>
          </div>
        </section>
      </div>
    </>
  )
}

/** Illustrated step icons — map with a red pin, calendar, QR code (concept, v2 §9.5). */
function StepIllustration({ kind }: { kind: string }) {
  if (kind === "map") {
    return (
      <span className="relative mx-auto flex h-16 w-16 items-center justify-center">
        <MapIcon className="h-14 w-14 text-emerald-600" strokeWidth={1.6} />
        <MapPin className="absolute -top-1 left-1/2 -translate-x-1/2 h-9 w-9 fill-red-500 text-white" strokeWidth={1.5} />
      </span>
    )
  }
  const Icon = kind === "calendar" ? CalendarDays : QrCode
  return (
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50">
      <Icon className="h-10 w-10 text-emerald-600" strokeWidth={1.7} />
    </span>
  )
}
