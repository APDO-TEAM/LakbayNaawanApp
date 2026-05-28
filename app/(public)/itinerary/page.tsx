import type { Metadata } from "next"
import { CalendarDays, MapPin, Route, ClipboardList } from "lucide-react"
import { ItineraryBuilder } from "./itinerary-builder"
import { getCircuitById } from "@/lib/services/tourism-circuit.service"

type CircuitStop = Awaited<ReturnType<typeof getCircuitById>> extends { stops: (infer S)[] } | null ? S : never

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

const HIGHLIGHTS = [
  { icon: MapPin, label: "48+ Destinations" },
  { icon: CalendarDays, label: "Multi-day trips" },
  { icon: ClipboardList, label: "Cost Estimation" },
]

interface ItineraryPageProps {
  searchParams: Promise<{ circuit?: string }>
}

export default async function ItineraryPage({ searchParams }: ItineraryPageProps) {
  const { circuit: circuitId } = await searchParams
  const circuit = circuitId ? await getCircuitById(circuitId) : null
  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/naawan-cover.png')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/50 to-black/70" />

        <div className="relative z-10 mx-auto max-w-4xl px-4 py-16 sm:py-24 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white/90 backdrop-blur-sm mb-5">
            <ClipboardList className="h-4 w-4 text-emerald-400" />
            Naawan Itinerary Builder
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight mb-4">
            Plan Your Perfect<br />
            <span className="text-emerald-400">Naawan Trip</span>
          </h1>
          <p className="text-white/80 max-w-xl mx-auto text-base sm:text-lg mb-8">
            Enter your trip details, choose a travel theme, and get a personalized
            day-by-day itinerary with cost estimates in just a few steps.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
                <Icon className="h-4 w-4 text-emerald-400" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Builder */}
      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-12">
        {/* Circuit pre-fill banner */}
        {circuit && (
          <div
            className="rounded-2xl border-2 p-4 mb-6 flex items-start gap-4"
            style={{ borderColor: circuit.color + "60", backgroundColor: circuit.color + "10" }}
          >
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: circuit.color + "20" }}
            >
              <Route className="h-5 w-5" style={{ color: circuit.color }} />
            </div>
            <div>
              <p className="font-bold text-stone-900 text-sm">Generating from circuit: {circuit.name}</p>
              <p className="text-xs text-stone-500 mt-0.5">
                {circuit.stops.filter((s: CircuitStop) => s.isActive).length} stops pre-loaded ·
                Theme will be set to Complete Circuit
              </p>
            </div>
          </div>
        )}
        <ItineraryBuilder circuitId={circuit?.id} circuitTheme={circuit ? "COMPLETE_CIRCUIT" : undefined} />
      </div>
    </div>
  )
}
