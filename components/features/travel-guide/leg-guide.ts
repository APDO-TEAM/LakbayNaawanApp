import type { GeneratedStop } from "@/lib/services/itinerary.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { mapsRouteUrl } from "./travel-guide-card"

const label = (t: string) => TRANSPORT_TYPE_LABELS[t as keyof typeof TRANSPORT_TYPE_LABELS] ?? t

export const NO_TRAVEL_INSTRUCTIONS = "Travel instructions not yet available."

/**
 * How to Get There for one itinerary leg (#162 §7), from the same data the timeline and cost use —
 * registered fare routes, the leg's distance and travel time. The steps are only the instructions the
 * Admin saved in the spot's Travel Guide (#334); with none it says "Travel instructions not yet
 * available." Nothing is written by the system. Shared by the page and the PDF/PNG (#238).
 */
export function legGuide(stop: GeneratedStop, hasOwnVehicle?: boolean) {
  const km = stop.distanceFromPreviousKm
  const minutes = estimateTravelMinutes(km)
  const registered = stop.fareRegistered ?? stop.transportCostFromPrevious > 0
  const walking = !hasOwnVehicle && stop.transportTypeFromPrevious === "WALKING"
  const steps = stop.travelInstructions ?? []

  return {
    label: `How to get to ${stop.spot.name}`,
    from: stop.transportFromLabel,
    ride: hasOwnVehicle ? "Own vehicle" : walking ? "Walking" : stop.transportTypeFromPrevious ? label(stop.transportTypeFromPrevious) : "Local transport",
    km,
    minutes,
    fare: hasOwnVehicle ? null : registered ? stop.transportCostFromPrevious : null,
    registered: !!hasOwnVehicle || walking || registered,
    steps,
    mapsUrl: mapsRouteUrl(stop.fromPoint, stop.spot, walking),
    note: steps.length ? null : NO_TRAVEL_INSTRUCTIONS,
  }
}
