"use client"

import { ChevronDown, ExternalLink, Map as MapIcon, Navigation } from "lucide-react"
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
      <section aria-label={`How to get to ${stop.spot.name}`} className="mx-3 mb-3 space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-stone-700">
        <p aria-label="Travel to this stop" title={`From ${stop.transportFromLabel}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-stone-900">{hasOwnVehicle ? "Own vehicle" : walking ? "Walking" : stop.transportTypeFromPrevious ? label(stop.transportTypeFromPrevious) : "Local transport"}</span>
          <span className="text-stone-300">•</span>
          <span>{km != null ? `${km.toFixed(1)} km` : "— km"}</span>
          <span className="text-stone-300">•</span>
          <span>~{minutes} min</span>
          {!hasOwnVehicle && (
            <>
              <span className="text-stone-300">•</span>
              {registered
                ? <span className="font-semibold text-emerald-800">{formatCurrency(stop.transportCostFromPrevious)} <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 font-medium text-emerald-700">(Registered Fare)</span></span>
                : <span className="font-semibold text-amber-700">Fare Not Registered</span>}
            </>
          )}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <ol className="flex-1 space-y-1">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>
          <a href={mapsRouteUrl(stop.fromPoint, stop.spot, walking)} target="_blank" rel="noopener noreferrer"
            className="print-hidden inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-emerald-200 bg-white px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-50">
            <MapIcon className="h-4 w-4" />View Route on Google Maps<ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        {!hasOwnVehicle && !walking && options.length > 1 && (
          <p className="text-stone-500">Also registered: {options.filter((o) => o.transportType !== stop.transportTypeFromPrevious).map((o) => `${label(o.transportType)} ${formatCurrency(o.fare)}`).join(" · ")}</p>
        )}
        {!hasOwnVehicle && !walking && !options.length && (
          <p className="text-stone-500">No registered ride for this trip yet. Tricycles and habal-habal are common in Naawan — ask the driver for the fare.</p>
        )}
      </section>
    </details>
  )
}
