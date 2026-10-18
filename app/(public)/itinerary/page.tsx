import type { Metadata } from "next"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { Route, ReceiptText, Heart, Plane, MapPin } from "lucide-react"
import { ItineraryBuilder } from "./itinerary-builder"
import { getTravelGuides } from "@/lib/services/travel-guides.service"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { pickPolaroids } from "@/lib/utils/polaroids"
import { PalmFrond, BroadLeaf, SoftWaves, TornEdge } from "@/components/features/home/decor"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })

const FEATURES = [
  { icon: Route, title: "Automated Itinerary", text: "We'll map the best route for you", tone: "bg-emerald-500" },
  { icon: ReceiptText, title: "Cost Transparency", text: "See official fares and entrance fees", tone: "bg-teal-500" },
  { icon: Heart, title: "Personalized Trip", text: "Based on your interests and budget", tone: "bg-rose-500" },
]

export default async function ItineraryPage() {
  const [guides, spots] = await Promise.all([
    getTravelGuides(),
    getPublishedSpots({ pageSize: 14, page: 1, sort: "featured" }).then((r) => r.spots).catch(() => []),
  ])
  const travelGuideCities = [...new Set(guides.map((g) => g.originCity))]
  const polaroids = pickPolaroids(spots)

  return (
    <div className="min-h-screen bg-[#f2f8f1]">
      {/* Hero — sunset photo, postcard collage, "Naawan is Home" (Revision Report v2 §9.4) */}
      <div className="relative overflow-hidden">
        <Image src="/naawan-cover.jpg" alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black/55" />

        {polaroids.length > 0 && (
          <div aria-hidden className="absolute left-4 xl:left-10 top-8 hidden lg:block w-72">
            {polaroids.map((p, i) => (
              <figure key={p.label}
                className={`absolute w-36 bg-white p-2 pb-1 shadow-2xl ${["left-0 top-0 -rotate-6", "left-32 top-2 rotate-6", "left-12 top-28 -rotate-2"][i]}`}>
                <div className="relative h-24 w-full overflow-hidden bg-stone-100">
                  <Image src={p.image} alt="" fill sizes="144px" className="object-cover" />
                </div>
                <figcaption className={`${script.className} text-center text-lg text-stone-800`}>{p.label}</figcaption>
              </figure>
            ))}
            <MapPin className="absolute -left-1 top-48 h-8 w-8 text-white drop-shadow" />
            <svg viewBox="0 0 120 60" className="absolute left-52 top-40 h-16 w-32 text-white/80" fill="none" aria-hidden>
              <path d="M2 55 C40 50 70 30 110 8" stroke="currentColor" strokeWidth="2" strokeDasharray="5 5" />
            </svg>
            <Plane className="absolute left-[19.5rem] top-32 h-8 w-8 -rotate-12 text-white drop-shadow" />
          </div>
        )}
        <p aria-hidden className={`${script.className} absolute right-6 xl:right-14 top-12 hidden -rotate-6 text-right text-5xl xl:text-6xl leading-tight text-white lg:block [text-shadow:0_2px_12px_rgba(0,0,0,.35)]`}>
          <span className="block">Naawan</span><span className="block">is Home</span>
          <Heart className="ml-auto mt-1 h-7 w-7" />
        </p>

        <div className="relative z-10 mx-auto max-w-3xl px-4 pt-10 pb-16 sm:pt-12 sm:pb-20 text-center">
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-white/85">Explore · Plan · Experience</p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-bold text-white leading-tight">Plan Your Perfect<br className="hidden sm:block" /> Naawan Trip in Seconds</h1>
          <p className="mt-2 text-white/85 text-base sm:text-lg">Let our smart system create the best itinerary for you</p>
          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            {FEATURES.map(({ icon: Icon, title, text, tone }) => (
              <li key={title} className="flex items-center gap-3">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-4 ring-white/20 ${tone}`}><Icon className="h-6 w-6 text-white" /></span>
                <span>
                  <span className="block text-sm font-bold text-white">{title}</span>
                  <span className="block text-xs text-white/80">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <TornEdge className="absolute inset-x-0 bottom-0 h-8 w-full text-[#f2f8f1]" />
      </div>

      {/* Builder on the mint, leafy background */}
      <div className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <SoftWaves className="absolute inset-x-0 top-40 h-72 w-full" />
          <PalmFrond className="absolute -left-12 top-4 h-64 w-64 text-emerald-800/20" />
          <PalmFrond flip className="absolute -right-12 top-24 h-64 w-64 text-emerald-800/20" />
          <BroadLeaf className="absolute -left-10 top-[40rem] h-64 w-52 text-emerald-700/15 rotate-[25deg]" />
          <PalmFrond flip className="absolute -right-16 bottom-10 h-80 w-80 text-emerald-800/20" />
          <PalmFrond className="absolute -left-16 bottom-0 h-72 w-72 text-emerald-800/20" />
        </div>
        {/* ItineraryBuilder controls its own max-width per step, since the result
            step needs much more horizontal room than the form steps. */}
        <div id="builder" className="relative px-4 py-8 sm:py-10">
          <ItineraryBuilder travelGuideCities={travelGuideCities} />
        </div>
      </div>
    </div>
  )
}
