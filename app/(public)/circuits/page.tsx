import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import {
  MapPin, Clock, ChevronRight, ArrowRight, Route,
  CalendarDays, ClipboardList,
} from "lucide-react"
import { getCircuits } from "@/lib/services/tourism-circuit.service"

type CircuitWithStops = Awaited<ReturnType<typeof getCircuits>>[number]
type CircuitStop = CircuitWithStops["stops"][number]
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "Tourism Circuits",
  description: "Curated themed travel routes across Naawan, Misamis Oriental.",
}

export const dynamic = "force-dynamic"

export default async function CircuitsPage() {
  const circuits = await getCircuits(true) // published only

  const hasCircuits = circuits.length > 0

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-teal-900 to-sky-900">
        <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <Badge className="mb-5 rounded-full border-0 bg-emerald-800 text-emerald-200 text-sm px-4 py-1.5">
            <Route className="mr-1.5 h-3.5 w-3.5" />
            Curated Routes
          </Badge>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white leading-tight tracking-tight mb-4">
            Tourism
            <span className="block text-emerald-400">Circuits</span>
          </h1>
          <p className="text-lg sm:text-xl text-white/75 max-w-2xl mx-auto leading-relaxed mb-8">
            Pre-planned themed routes that combine the best of Naawan — its coastlines,
            heritage, farms, and flavors — all in one seamless travel experience.
          </p>
          {hasCircuits && (
            <div className="inline-flex flex-wrap justify-center gap-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm px-8 py-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-white">{circuits.length}</p>
                <p className="text-xs text-white/60">Circuits</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-white">
                  {(circuits as CircuitWithStops[]).reduce((sum: number, c: CircuitWithStops) => sum + c.stops.length, 0)}
                </p>
                <p className="text-xs text-white/60">Total Stops</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Circuit cards or empty */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {!hasCircuits ? (
            <div className="text-center py-20">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-stone-100 mx-auto mb-5">
                <Route className="h-10 w-10 text-stone-400" />
              </div>
              <h2 className="text-2xl font-bold text-stone-900 mb-2">No Circuits Published Yet</h2>
              <p className="text-stone-500 max-w-sm mx-auto mb-6">
                The Naawan Tourism Office is finalizing curated routes. Browse individual destinations while you wait.
              </p>
              <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                <Link href="/destinations">
                  Browse Destinations
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-8">
              {(circuits as CircuitWithStops[]).map((circuit: CircuitWithStops) => (
                <CircuitCard key={circuit.id} circuit={circuit} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      {hasCircuits && (
        <section className="pb-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <Separator className="mb-10" />
            <p className="text-stone-500 text-base mb-5">Want a custom trip instead?</p>
            <Button asChild size="lg" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-8 h-12 text-base">
              <Link href="/itinerary">
                <ClipboardList className="mr-2 h-5 w-5" />
                Build a Custom Itinerary
              </Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

// ─── Circuit card ─────────────────────────────────────────────────────────────

function CircuitCard({ circuit }: { circuit: CircuitWithStops }) {
  const activeStops = circuit.stops.filter((s: CircuitStop) => s.isActive)
  const coverSpot = activeStops[0]?.spot

  return (
    <div className="rounded-3xl border border-stone-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-200">
      {/* Banner */}
      <div
        className="relative h-48 sm:h-56 overflow-hidden"
        style={{ backgroundColor: circuit.color + "22" }}
      >
        {circuit.coverImage ? (
          <Image
            src={circuit.coverImage}
            alt={circuit.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 800px"
          />
        ) : coverSpot?.coverImage ? (
          <Image
            src={coverSpot.coverImage}
            alt={circuit.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 800px"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Route className="h-20 w-20 opacity-20" style={{ color: circuit.color }} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">{circuit.name}</h2>
          <div className="flex flex-wrap gap-3 mt-2">
            <span className="flex items-center gap-1.5 text-sm text-white/80">
              <MapPin className="h-4 w-4" />
              {activeStops.length} stop{activeStops.length !== 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1.5 text-sm text-white/80">
              <Clock className="h-4 w-4" />
              ~{Math.ceil(activeStops.length * 1.5)} hrs
            </span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 sm:p-6">
        {circuit.description && (
          <p className="text-stone-600 text-base leading-relaxed mb-5">{circuit.description}</p>
        )}

        {/* Stops list */}
        {activeStops.length > 0 && (
          <div className="space-y-2 mb-6">
            <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">Route Stops</p>
            {activeStops.map((stop: CircuitStop, idx: number) => (
              <div key={stop.id} className="flex items-center gap-3">
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: circuit.color }}
                >
                  {idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/destinations/${stop.spot.slug}`}
                    className="text-sm font-semibold text-stone-900 hover:text-emerald-700 truncate block"
                  >
                    {stop.spot.name}
                  </Link>
                  {stop.spot.address && (
                    <p className="text-xs text-stone-400 truncate">{stop.spot.address}</p>
                  )}
                </div>
                {stop.spot.category && (
                  <span
                    className="hidden sm:inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: stop.spot.category.color }}
                  >
                    {stop.spot.category.name}
                  </span>
                )}
                {stop.notes && (
                  <p className="hidden sm:block text-xs text-stone-400 shrink-0 max-w-[120px] truncate">
                    {stop.notes}
                  </p>
                )}
              </div>
            ))}
            {/* Connecting line visual */}
            <div className="relative pl-3.5">
              <div
                className="absolute left-0 top-0 bottom-0 w-0.5 rounded-full"
                style={{ backgroundColor: circuit.color + "40", marginLeft: "2px" }}
              />
            </div>
          </div>
        )}

        <Separator className="mb-5" />

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            asChild
            className="flex-1 rounded-xl h-11 text-base font-semibold text-white"
            style={{ backgroundColor: circuit.color }}
          >
            <Link href={`/itinerary?circuit=${circuit.id}`}>
              <CalendarDays className="mr-2 h-4 w-4" />
              Generate Itinerary
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl h-11 text-base">
            <Link href="/destinations">
              Browse Stops
              <ChevronRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
