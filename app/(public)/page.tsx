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
import type { TouristSpotCard } from "@/types"

const FEATURED_SPOTS: TouristSpotCard[] = [
  {
    id: "1",
    name: "Naawan White Beach",
    slug: "naawan-white-beach",
    shortDesc:
      "A pristine white sand beach with crystal-clear waters perfect for swimming and snorkeling along Macajalar Bay.",
    coverImage: null,
    address: "Barangay Poblacion, Naawan, Misamis Oriental",
    barangay: "Poblacion",
    entryFee: 50,
    rating: 4.8,
    reviewCount: 124,
    visitCount: 3200,
    status: "PUBLISHED",
    category: { id: "1", name: "Beach", icon: "Waves", color: "#0284C7" },
  },
  {
    id: "2",
    name: "Mount Naawan Trail",
    slug: "mount-naawan-trail",
    shortDesc:
      "A scenic mountain trail offering panoramic views of Macajalar Bay and the lush foothills of Misamis Oriental.",
    coverImage: null,
    address: "Barangay Upper Naawan, Naawan, Misamis Oriental",
    barangay: "Upper Naawan",
    entryFee: 30,
    rating: 4.6,
    reviewCount: 89,
    visitCount: 1800,
    status: "PUBLISHED",
    category: { id: "2", name: "Mountain", icon: "Mountain", color: "#059669" },
  },
  {
    id: "3",
    name: "Naawan Heritage Church",
    slug: "naawan-heritage-church",
    shortDesc:
      "A centuries-old church showcasing Spanish colonial architecture and the deep-rooted faith of the Naawanon people.",
    coverImage: null,
    address: "Poblacion, Naawan, Misamis Oriental",
    barangay: "Poblacion",
    entryFee: null,
    rating: 4.9,
    reviewCount: 56,
    visitCount: 5100,
    status: "PUBLISHED",
    category: { id: "3", name: "Heritage", icon: "Landmark", color: "#D97706" },
  },
]

const CIRCUITS = [
  {
    id: "coastal",
    name: "Coastal Escape",
    tagline: "Sun, sand, and sea along Naawan's coastline",
    stops: 4,
    color: "#0284C7",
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
    color: "#D97706",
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
    color: "#059669",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-500",
    textColor: "text-emerald-700",
    icon: TreePine,
  },
]

const STATS = [
  { value: "48+", label: "Destinations", icon: MapPin },
  { value: "10K+", label: "Annual Visitors", icon: Users },
  { value: "3", label: "Tourism Circuits", icon: Route },
  { value: "1948", label: "Established", icon: Star },
]

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: MapPin,
    title: "Search & Browse",
    desc: "Discover 48+ destinations across Naawan — from hidden coves to cultural landmarks.",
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

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-teal-900 to-sky-900" />
        <div className="absolute inset-0 bg-black/30" />

        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white/80 backdrop-blur-sm mb-8">
            <Leaf className="h-4 w-4 text-emerald-400" />
            Official Naawan Tourism Platform
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white leading-tight tracking-tight">
            Discover the Hidden
            <br />
            <span className="text-emerald-400">Paradise of Naawan</span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-white/75 max-w-2xl mx-auto leading-relaxed">
            Explore pristine beaches, lush mountains, and rich cultural heritage
            in Misamis Oriental&apos;s best-kept secret.
          </p>

          <div className="mt-10 mx-auto max-w-xl">
            <div className="flex items-center gap-3 rounded-2xl bg-white p-2 shadow-2xl">
              <Search className="ml-3 h-5 w-5 shrink-0 text-stone-400" />
              <input
                type="text"
                placeholder="Search destinations, circuits, activities..."
                className="flex-1 bg-transparent py-2 text-stone-800 placeholder:text-stone-400 outline-none text-sm"
              />
              <Button className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-6">
                Explore
              </Button>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-4 text-sm text-white/70">
            <div className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-emerald-400" />
              48+ Destinations
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-emerald-400" />
              Official Tourism Partner
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-emerald-400" />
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
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {STATS.map(({ value, label, icon: Icon }, i) => (
              <div
                key={label}
                className={`flex flex-col items-center text-center ${
                  i < STATS.length - 1 ? "lg:border-r lg:border-stone-100" : ""
                }`}
              >
                <Icon className="h-6 w-6 text-emerald-600 mb-2" />
                <span className="text-4xl font-bold text-emerald-600">{value}</span>
                <span className="mt-1 text-sm text-stone-500">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Destinations */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4 rounded-full border-emerald-200 text-emerald-700 bg-emerald-50">
              Featured
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
              Featured Destinations
            </h2>
            <p className="mt-3 text-stone-500 max-w-xl mx-auto">
              From hidden coves to cultural landmarks — Naawan has something for every kind of traveler.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURED_SPOTS.map((spot) => (
              <DestinationCard key={spot.id} spot={spot} />
            ))}
          </div>

          <div className="mt-10 text-center">
            <Button asChild variant="outline" size="lg" className="rounded-xl border-stone-300 hover:border-emerald-500 hover:text-emerald-600">
              <Link href="/destinations">
                View All Destinations
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Tourism Circuits */}
      <section className="bg-stone-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4 rounded-full border-sky-200 text-sky-700 bg-sky-50">
              Curated Routes
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
              Explore Our Tourism Circuits
            </h2>
            <p className="mt-3 text-stone-500 max-w-xl mx-auto">
              Curated themed routes to make the most of your time in Naawan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {CIRCUITS.map(({ id, name, tagline, stops, bgColor, borderColor, textColor, icon: Icon }) => (
              <div
                key={id}
                className={`${bgColor} rounded-2xl p-6 border-l-4 ${borderColor} hover:shadow-md transition-shadow duration-200`}
              >
                <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl mb-4 ${bgColor}`}>
                  <Icon className={`h-6 w-6 ${textColor}`} />
                </div>
                <h3 className={`text-lg font-bold ${textColor} mb-2`}>{name}</h3>
                <p className="text-sm text-stone-600 mb-4 leading-relaxed">
                  {tagline}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-stone-500">{stops} stops</span>
                  <Link
                    href={`/circuits#${id}`}
                    className={`text-sm font-medium ${textColor} flex items-center gap-1 hover:gap-2 transition-all`}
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
      <section id="how-it-works" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
              Plan Your Visit in 3 Simple Steps
            </h2>
            <p className="mt-3 text-stone-500 max-w-xl mx-auto">
              LakbayNaawan makes trip planning effortless — from discovery to check-in.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {HOW_IT_WORKS.map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="flex flex-col items-center text-center">
                <div className="relative mb-6">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100">
                    <Icon className="h-8 w-8 text-emerald-600" />
                  </div>
                  <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                    {step}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-stone-900 mb-2">{title}</h3>
                <p className="text-sm text-stone-500 leading-relaxed max-w-xs">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Itinerary CTA */}
      <section className="bg-emerald-950 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge className="mb-6 rounded-full bg-emerald-800 text-emerald-200 border-0">
                Itinerary Builder
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
                Plan Your Perfect
                <br />
                Naawan Adventure
              </h2>
              <p className="mt-4 text-emerald-200/80 leading-relaxed">
                Use our smart itinerary builder to craft a day-by-day travel plan tailored to
                your interests. Add destinations, set time slots, and share your plan with friends
                — all in one place.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Button
                  asChild
                  size="lg"
                  className="rounded-xl bg-white text-emerald-900 hover:bg-emerald-50"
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
                  className="rounded-xl border-white/30 text-white hover:bg-white/10"
                >
                  <Link href="/destinations">Browse Destinations</Link>
                </Button>
              </div>
            </div>

            <div className="bg-white/10 rounded-2xl p-6 border border-white/10 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-white font-semibold">My Naawan 2-Day Trip</h3>
                <Badge className="bg-emerald-700 text-emerald-100 border-0 text-xs">Draft</Badge>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
                    Day 1 — Coastal & Heritage
                  </p>
                  <div className="space-y-2">
                    {[
                      { time: "9:00 AM", name: "Naawan White Beach", tag: "Beach" },
                      { time: "2:00 PM", name: "Naawan Heritage Church", tag: "Heritage" },
                    ].map(({ time, name, tag }) => (
                      <div
                        key={name}
                        className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 border border-white/10"
                      >
                        <span className="text-xs text-emerald-400 w-16 shrink-0">{time}</span>
                        <span className="text-sm text-white flex-1">{name}</span>
                        <span className="text-xs text-white/50">{tag}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
                    Day 2 — Nature & Adventure
                  </p>
                  <div
                    className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 border border-white/10"
                  >
                    <span className="text-xs text-emerald-400 w-16 shrink-0">7:00 AM</span>
                    <span className="text-sm text-white flex-1">Mount Naawan Trail</span>
                    <span className="text-xs text-white/50">Mountain</span>
                  </div>
                </div>
              </div>

              <Button
                asChild
                className="w-full mt-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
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
