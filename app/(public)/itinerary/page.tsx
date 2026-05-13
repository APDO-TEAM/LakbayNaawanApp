import type { Metadata } from "next"
import { ItineraryBuilder } from "./itinerary-builder"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export default function ItineraryPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-sky-900 py-12 px-4">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-emerald-400 text-sm font-medium uppercase tracking-wider mb-3">
            Smart Itinerary Builder
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight mb-3">
            Plan Your Perfect Naawan Trip
          </h1>
          <p className="text-white/70 max-w-xl mx-auto">
            Enter your trip details, choose a travel theme, and get a personalized
            day-by-day itinerary with estimated costs — instantly.
          </p>
        </div>
      </div>

      {/* Builder */}
      <div className="mx-auto max-w-4xl px-4 py-10">
        <ItineraryBuilder />
      </div>
    </div>
  )
}
