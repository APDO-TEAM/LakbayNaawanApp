import type { Metadata } from "next"
import { Sparkles } from "lucide-react"
import { ItineraryBuilder } from "./itinerary-builder"
import { getTravelGuides } from "@/lib/services/travel-guides.service"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

export default async function ItineraryPage() {
  const guides = await getTravelGuides()
  const travelGuideCities = [...new Set(guides.map((g) => g.originCity))]

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/naawan-cover.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/45 to-black/65" />

        <div className="relative z-10 mx-auto max-w-2xl px-4 py-16 sm:py-24 text-center">
          {/* "Powered by AI" pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/40 bg-violet-500/20 px-4 py-1.5 text-sm font-semibold text-violet-200 backdrop-blur-sm mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by AI
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight mb-3">
            Plan Your Perfect<br />Naawan Trip in Seconds
          </h1>
          <p className="text-white/75 text-base sm:text-lg mb-10">
            Let our smart system create the best itinerary for you
          </p>

          {/* Feature cards */}
          <div className="grid grid-cols-2 gap-3 mb-8 max-w-sm mx-auto">
            <div className="rounded-2xl border border-white/10 bg-white/10 backdrop-blur-sm p-4 text-left">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/30 mb-2.5">
                <Sparkles className="h-4.5 w-4.5 text-violet-300" style={{ height: "18px", width: "18px" }} />
              </div>
              <p className="font-bold text-white text-sm">Automated Itinerary</p>
              <p className="text-white/60 text-xs mt-0.5">We&apos;ll map the best route for you</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 backdrop-blur-sm p-4 text-left">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/30 mb-2.5">
                <svg className="h-[18px] w-[18px] text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <p className="font-bold text-white text-sm">Cost Transparency</p>
              <p className="text-white/60 text-xs mt-0.5">See official fares and entrance fees</p>
            </div>
          </div>

          {/* CTA buttons */}
          <div className="space-y-3">
            <div>
              <a
                href="#builder"
                className="inline-flex flex-col items-center gap-0.5 w-full max-w-xs rounded-2xl bg-violet-600 hover:bg-violet-700 text-white px-6 py-4 font-bold text-base transition-colors shadow-lg shadow-violet-900/30"
              >
                <span>✦ Automate My Itinerary ✦</span>
                <span className="text-violet-200 text-xs font-normal">• Smart route and cost planning •</span>
              </a>
            </div>
            <div>
              <a
                href="#builder"
                className="inline-flex items-center gap-2 w-full max-w-xs justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm text-white px-6 py-3 text-sm font-semibold hover:bg-white/15 transition-colors"
              >
                <svg className="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                Price Transparency Guarantee
                <span className="text-white/50">·</span>
                <span className="text-white/70 font-normal">Official rates • No hidden fees</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Builder — ItineraryBuilder controls its own max-width per step, since
          the result step needs much more horizontal room than the form steps. */}
      <div id="builder" className="px-4 py-10 sm:py-12">
        <ItineraryBuilder travelGuideCities={travelGuideCities} />
      </div>
    </div>
  )
}
