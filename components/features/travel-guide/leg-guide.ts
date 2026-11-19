import type { GeneratedStop } from "@/lib/services/itinerary.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { formatCurrency } from "@/lib/utils/format"
import { mapsRouteUrl } from "./travel-guide-card"

const label = (t: string) => TRANSPORT_TYPE_LABELS[t as keyof typeof TRANSPORT_TYPE_LABELS] ?? t

/**
 * How to Get There for one itinerary leg (#162 §7), from the same data the timeline and cost use —
 * registered fare routes, the leg's distance and travel time. Nothing is invented: with no registered
 * fare it says so, and pickup points are not made up. Shared by the page and the PDF/PNG (#238).
 */
export function legGuide(stop: GeneratedStop, hasOwnVehicle?: boolean) {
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

  return {
    label: `How to get to ${stop.spot.name}`,
    from: stop.transportFromLabel,
    ride: hasOwnVehicle ? "Own vehicle" : walking ? "Walking" : stop.transportTypeFromPrevious ? label(stop.transportTypeFromPrevious) : "Local transport",
    km,
    minutes,
    fare: hasOwnVehicle ? null : registered ? stop.transportCostFromPrevious : null,
    registered: !!hasOwnVehicle || registered,
    steps,
    mapsUrl: mapsRouteUrl(stop.fromPoint, stop.spot, walking),
    // The fare is shown once, above; other registered rides aren't repeated (#237)
    note: !hasOwnVehicle && !walking && !options.length ? "No registered ride for this trip yet. Tricycles and habal-habal are common in Naawan — ask the driver for the fare." : null,
  }
}
