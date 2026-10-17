import type { Metadata } from "next"
import Image from "next/image"
import { Route, ReceiptText, Heart } from "lucide-react"
import { ItineraryBuilder } from "./itinerary-builder"
import { getTravelGuides } from "@/lib/services/travel-guides.service"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

const FEATURES = [
  { icon: Route, title: "Automated Itinerary", text: "We'll map the best route for you", tone: "bg-emerald-500" },
  { icon: ReceiptText, title: "Cost Transparency", text: "See official fares and entrance fees", tone: "bg-teal-500" },
  { icon: Heart, title: "Personalized Trip", text: "Based on your interests and budget", tone: "bg-rose-500" },
]

export default async function ItineraryPage() {
  const guides = await getTravelGuides()
  const travelGuideCities = [...new Set(guides.map((g) => g.originCity))]

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Compact hero — the builder below is the focus (Revision Report v2 §9.4) */}
      <div className="relative overflow-hidden">
        <Image src="/naawan-cover.jpg" alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/70 via-emerald-950/55 to-emerald-950/75" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:py-14 text-center">
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-white/80">Explore · Plan · Experience</p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-bold text-white leading-tight">Plan Your Perfect Naawan Trip in Seconds</h1>
          <p className="mt-2 text-white/80 text-base sm:text-lg">Let our smart system create the best itinerary for you</p>
          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left max-w-3xl mx-auto">
            {FEATURES.map(({ icon: Icon, title, text, tone }) => (
              <li key={title} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-5 w-5 text-white" /></span>
                <span>
                  <span className="block text-sm font-bold text-white">{title}</span>
                  <span className="block text-xs text-white/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Builder — ItineraryBuilder controls its own max-width per step, since
          the result step needs much more horizontal room than the form steps. */}
      <div id="builder" className="px-4 py-8 sm:py-10">
        <ItineraryBuilder travelGuideCities={travelGuideCities} />
      </div>
    </div>
  )
}
