import Link from "next/link"
import { CalendarPlus, MapPin, Signpost } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { TRAVEL_GUIDE_START } from "@/lib/validations/spot-travel-guide.schema"
import { stepFare } from "@/lib/utils/travel-guide-fares"
import { formatCurrency } from "@/lib/utils/format"
import { haversineKm, NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { mapsRouteUrl, TravelGuideCard } from "@/components/features/travel-guide/travel-guide-card"
import type { getActiveTravelGuideForSpot } from "@/lib/services/spot-travel-guide.service"
import { getRouteInfo } from "@/lib/services/route-info.service"
import { guideShape } from "@/lib/utils/travel-guide-shape"

type Guide = NonNullable<Awaited<ReturnType<typeof getActiveTravelGuideForSpot>>>

const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!
const label = (t: string) => TRANSPORT_TYPE_LABELS[t as keyof typeof TRANSPORT_TYPE_LABELS] ?? t

/** The guide's rides as numbered steps, worded like the itinerary's How to Get There. */
export function guideSteps(guide: Guide, spot: { name: string; barangay?: string | null }) {
  const steps: string[] = []
  const many = guide.steps.length > 1
  for (const s of guide.steps) {
    const fare = stepFare(s)
    const walk = s.transportType === "WALKING"
    const priced = fare != null && fare > 0 ? ` — ${s.fareRouteId ? "registered fare" : "fare"} ${formatCurrency(fare)}` : ""
    steps.push(walk
      ? `From ${s.boardingLocation}, walk to ${s.dropOffLocation}.`
      : `From ${s.boardingLocation}, take a ${label(s.transportType)}${many ? ` to ${s.dropOffLocation}` : ""}${priced}.`)
    // The admin's own directions, when they say more than "Ride a …" / "Walk to …"
    if (s.instruction && !/^(ride|walk|take)\b/i.test(s.instruction.trim())) steps.push(s.instruction)
  }
  const last = guide.steps[guide.steps.length - 1]
  if (!last || last.transportType !== "WALKING") {
    steps.push(`Tell the driver you're going to ${spot.name}${spot.barangay ? ` in Brgy. ${spot.barangay}` : ""}.`)
    steps.push(`Get off at ${last?.dropOffLocation ?? spot.name}.`)
  } else {
    steps.push(`Arrive at ${spot.name}.`)
  }
  return steps
}

/**
 * Travel Guide (How to Get Here) in the spot page's sidebar: the same green card as the itinerary's
 * How to Get There (#237) — ride, distance, time, the registered fare once, numbered steps from
 * Naawan Bus Terminal and View Route on Google Maps — then Plan My Itinerary.
 */
export async function SpotTravelGuide({ guide, spotName, spotSlug, spot }: {
  guide: Guide | null
  spotName: string
  spotSlug: string
  spot?: { lat: number | null; lng: number | null; barangay?: string | null }
}) {
  const point = spot?.lat != null && spot?.lng != null ? { lat: spot.lat, lng: spot.lng } : null
  const km = point ? Math.round(haversineKm(TERMINAL.lat, TERMINAL.lng, point.lat, point.lng) * 10) / 10 : null
  // A guide made in the editor (#239): rides on the same route, each with its fare, the admin's
  // instructions, and the map route's distance and time (or "Route Information Unavailable")
  const shape = guide ? guideShape(guide.steps) : null
  const mapRoute = shape?.kind === "options" && point ? await getRouteInfo(TERMINAL, point) : null
  const mapsUrl = point ? mapsRouteUrl(TERMINAL, point) : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spotName}, Naawan, Misamis Oriental`)}`
  return (
    <div className="space-y-3">
      <section id="travel-guide" aria-label="Travel Guide" className="scroll-mt-32 rounded-2xl border border-stone-100 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2.5 font-bold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><Signpost className="h-4 w-4" /></span>
          Travel Guide <span className="font-medium text-stone-500">(How to Get Here)</span>
        </h2>
        {!guide ? (
          <p className="mt-4 rounded-xl border border-stone-100 bg-stone-50 px-4 py-5 text-center text-sm text-stone-500">Travel Guide Not Available</p>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="flex items-center gap-1.5 text-sm text-stone-600"><MapPin className="h-3.5 w-3.5 text-emerald-600" />Starting point: <span className="font-semibold text-stone-900">{TRAVEL_GUIDE_START}</span></p>
            {shape?.kind === "options" ? (
              <TravelGuideCard
                label={`How to get to ${spotName}`}
                stacked
                className="text-sm"
                ride={shape.rides.map((r) => label(r.transportType)).join(" / ")}
                km={mapRoute?.km ?? null}
                minutes={mapRoute?.minutes ?? 0}
                travelTime={mapRoute ? `~${mapRoute.minutes} min` : "Route Information Unavailable"}
                fare={null}
                registered
                fares={shape.rides.filter((r) => r.transportType !== "WALKING").map((r) => ({ label: label(r.transportType), fare: stepFare(r) }))}
                steps={shape.instructions}
                mapsUrl={mapsUrl}
              />
            ) : (
              <TravelGuideCard
                label={`How to get to ${spotName}`}
                stacked
                className="text-sm"
                ride={[...new Set(guide.steps.map((s) => label(s.transportType)))].join(" + ")}
                km={km}
                minutes={estimateTravelMinutes(km)}
                travelTime={guide.estimatedTravelTime}
                fare={guide.totalFare}
                registered={guide.totalFare != null}
                steps={guideSteps(guide, { name: spotName, barangay: spot?.barangay })}
                mapsUrl={mapsUrl}
              />
            )}
          </div>
        )}
      </section>
      <Button asChild className="h-11 w-full rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
        <Link href={`/itinerary?spot=${encodeURIComponent(spotSlug)}`}>
          <CalendarPlus className="mr-2 h-4 w-4" />Plan My Itinerary
        </Link>
      </Button>
    </div>
  )
}
