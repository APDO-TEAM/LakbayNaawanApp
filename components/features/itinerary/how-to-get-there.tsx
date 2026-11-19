"use client"

import { ChevronDown, Navigation } from "lucide-react"
import { mapsRouteUrl, TravelGuideCard } from "@/components/features/travel-guide/travel-guide-card"

import type { GeneratedStop } from "@/lib/services/itinerary.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { formatCurrency } from "@/lib/utils/format"

// How to Get There (#162 §7): one ride of the itinerary, explained from the same data the timeline
// and cost use — registered fare routes, the leg's distance and travel time. Nothing is invented:
// with no registered fare it says so, and pickup points are not made up.

const label = (t: string) => TRANSPORT_TYPE_LABELS[t as keyof typeof TRANSPORT_TYPE_LABELS] ?? t


export function HowToGetThere({ stop, hasOwnVehicle, defaultOpen = false }: { stop: GeneratedStop; hasOwnVehicle?: boolean; defaultOpen?: boolean }) {
  const km = stop.distanceFromPreviousKm
  const minutes = estimateTravelMinutes(km)
  const options = stop.rideOptions ?? []
  const registered = stop.fareRegistered ?? stop.transportCostFromPrevious > 0
  const walking = !hasOwnVehicle && stop.transportTypeFromPrevious === "WALKING"
  const ride = stop.transportTypeFromPrevious ? label(stop.transportTypeFromPrevious) : "local transport (tricycle or habal-habal)"
  const to = `${stop.spot.name}${stop.spot.barangay ? ` in Brgy. ${stop.spot.barangay}` : ""}`
  const distance = km != null ? `about ${km.toFixed(1)} km, ~${minutes} min` : `~${minutes} min`

  const steps = hasOwnVehicle
    ? [`Drive from ${stop.transportFromLabel} to ${to} (${distance}).`, "Follow the route on Google Maps; parking may have a small fee."]
    : walking
      ? [`Walk from ${stop.transportFromLabel} to ${to} (${distance}).`, "If it's too far or hot, a tricycle is usually available on the main road."]
      : [
          `From ${stop.transportFromLabel}, take a ${ride}${registered ? ` — registered fare ${formatCurrency(stop.transportCostFromPrevious)}` : ""}.`,
          `Tell the driver you're going to ${to}.`,
          registered ? `Get off at ${stop.spot.name}.` : `No fare is registered for this ride yet — agree on the fare with the driver before you go, then get off at ${stop.spot.name}.`,
        ]

  // A row inside the destination card (#214): the ride, its fare status, short directions and the map
  return (
    <details className="group/how" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-stone-800 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2"><Navigation className="h-4 w-4 text-stone-500" />How to Get There</span>
        <ChevronDown className="h-4 w-4 text-stone-400 transition group-open/how:rotate-180" />
      </summary>
      <TravelGuideCard
        label={`How to get to ${stop.spot.name}`}
        className="mx-3 mb-3"
        ride={hasOwnVehicle ? "Own vehicle" : walking ? "Walking" : stop.transportTypeFromPrevious ? label(stop.transportTypeFromPrevious) : "Local transport"}
        km={km}
        minutes={minutes}
        fare={hasOwnVehicle ? null : registered ? stop.transportCostFromPrevious : null}
        registered={hasOwnVehicle || registered}
        steps={steps}
        mapsUrl={mapsRouteUrl(stop.fromPoint, stop.spot, walking)}
        // The fare is shown once, above; other registered rides aren't repeated here (#237)
        note={!hasOwnVehicle && !walking && !options.length ? "No registered ride for this trip yet. Tricycles and habal-habal are common in Naawan — ask the driver for the fare." : null}
      />
    </details>
  )
}
