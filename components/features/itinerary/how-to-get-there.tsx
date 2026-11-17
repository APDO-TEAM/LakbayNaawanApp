"use client"

import { ChevronDown, ExternalLink, Navigation } from "lucide-react"
import type { GeneratedStop } from "@/lib/services/itinerary.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { formatCurrency } from "@/lib/utils/format"

// How to Get There (#162 §7): one ride of the itinerary, explained from the same data the timeline
// and cost use — registered fare routes, the leg's distance and travel time. Nothing is invented:
// with no registered fare it says so, and pickup points are not made up.

const label = (t: string) => TRANSPORT_TYPE_LABELS[t as keyof typeof TRANSPORT_TYPE_LABELS] ?? t

export function mapsRouteUrl(from: { lat: number; lng: number } | null | undefined, to: { lat: number; lng: number }, walking = false) {
  const q = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: walking ? "walking" : "driving" })
  if (from) q.set("origin", `${from.lat},${from.lng}`)
  return `https://www.google.com/maps/dir/?${q}`
}

export function HowToGetThere({ stop, hasOwnVehicle }: { stop: GeneratedStop; hasOwnVehicle?: boolean }) {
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

  return (
    <details className="group/how print-hidden mt-1.5">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline [&::-webkit-details-marker]:hidden">
        <Navigation className="h-3.5 w-3.5" />How to Get There
        <ChevronDown className="h-3.5 w-3.5 transition group-open/how:rotate-180" />
      </summary>
      <section aria-label={`How to get to ${stop.spot.name}`} className="mt-2 space-y-3 rounded-xl border border-emerald-100 bg-white p-3 text-xs text-stone-700">
        <p className="font-semibold text-stone-900">{stop.transportFromLabel} → {stop.spot.name}</p>
        <dl className="grid grid-cols-3 gap-2">
          <div><dt className="text-stone-500">Distance</dt><dd className="font-semibold">{km != null ? `${km.toFixed(1)} km` : "—"}</dd></div>
          <div><dt className="text-stone-500">Travel time</dt><dd className="font-semibold">~{minutes} min</dd></div>
          <div>
            <dt className="text-stone-500">Fare</dt>
            <dd className="font-semibold">{hasOwnVehicle ? "Own vehicle" : walking ? "Free (walking)" : registered ? formatCurrency(stop.transportCostFromPrevious) : <span className="text-amber-700">Not registered</span>}</dd>
          </div>
        </dl>
        {!hasOwnVehicle && (
          <div>
            <p className="font-semibold text-stone-900">Available transportation</p>
            {options.length ? (
              <ul aria-label="Available transportation" className="mt-1 space-y-0.5">
                {options.map((o) => (
                  <li key={o.transportType} className="flex justify-between">
                    <span>{label(o.transportType)}{o.transportType === stop.transportTypeFromPrevious ? " (in your plan)" : ""}</span>
                    <span className="font-semibold text-emerald-700">{formatCurrency(o.fare)} <span className="font-normal text-stone-500">registered</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-stone-500">No registered ride for this trip yet. Tricycles and habal-habal are common in Naawan — ask the driver for the fare.</p>
            )}
          </div>
        )}
        <div>
          <p className="font-semibold text-stone-900">Directions</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
        <a href={mapsRouteUrl(stop.fromPoint, stop.spot, walking)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline">
          View Route on Google Maps<ExternalLink className="h-3.5 w-3.5" />
        </a>
      </section>
    </details>
  )
}
