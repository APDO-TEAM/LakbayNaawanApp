import { ExternalLink, Map as MapIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"

/** Google Maps directions from a point (or the visitor's location) to a place. */
export function mapsRouteUrl(from: { lat: number; lng: number } | null | undefined, to: { lat: number; lng: number }, walking = false) {
  const q = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: walking ? "walking" : "driving" })
  if (from) q.set("origin", `${from.lat},${from.lng}`)
  return `https://www.google.com/maps/dir/?${q}`
}

/**
 * The green Travel Guide card (#237): ride • distance • time • fare (Registered Fare), numbered steps
 * and View Route on Google Maps. One design for the itinerary's How to Get There, the Tourist Spot
 * Details page and the downloads, so they always look alike. The fare appears once, in the header.
 */
export function TravelGuideCard({ ride, km, minutes, travelTime, fare, registered, fares, steps, mapsUrl, note, stacked = false, label, className, printed = false }: {
  ride: string
  km: number | null
  minutes: number
  /** Shown instead of "~N min" when the guide has its own travel time (e.g. "20–30 minutes") */
  travelTime?: string | null
  /** Fare to show, or null when no fare is registered */
  fare: number | null
  registered: boolean
  /** Several rides on the same route (#239): each one's fare, shown under the header instead of one fare */
  fares?: { label: string; fare: number | null }[]
  steps: string[]
  mapsUrl: string
  note?: string | null
  /** Narrow places (a sidebar): the map button goes under the steps */
  stacked?: boolean
  label?: string
  className?: string
  /** In the PDF/PNG: no button (it can't be clicked); the steps get the full width */
  printed?: boolean
}) {
  return (
    <section aria-label={label} className={cn("space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-stone-700", className)}>
      <p aria-label="Travel to this stop" className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-stone-900">{ride}</span>
        <span className="text-stone-300">•</span>
        <span>{km != null ? `${km.toFixed(1)} km` : "— km"}</span>
        <span className="text-stone-300">•</span>
        <span>{travelTime ?? `~${minutes} min`}</span>
        {!fares && (fare != null || !registered) && (
          <>
            <span className="text-stone-300">•</span>
            {registered && fare != null
              ? <span className="font-semibold text-emerald-800">{formatCurrency(fare)} <span className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 font-medium text-emerald-700">(Registered Fare)</span></span>
              : <span className="font-semibold text-amber-700">Fare Not Registered</span>}
          </>
        )}
      </p>
      {fares && fares.length > 0 && (
        <ul aria-label="Fares" className="flex flex-wrap gap-1.5">
          {fares.map((f) => (
            <li key={f.label} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5">
              {f.fare != null
                ? <><span className="font-semibold text-emerald-900">{f.label}: {formatCurrency(f.fare)}</span> <span className="italic text-emerald-700">(Registered Fare)</span></>
                : <span className="font-semibold text-amber-700">{f.label}: Fare Not Registered</span>}
            </li>
          ))}
        </ul>
      )}
      <div className={cn("flex flex-col gap-3", !stacked && "sm:flex-row sm:items-start")}>
        <ol aria-label="Travel steps" className="flex-1 space-y-1">
          {steps.map((s, i) => (
            <li key={`${i}-${s}`} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">{i + 1}</span><span>{s}</span></li>
          ))}
        </ol>
        {!printed && <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
          className="print-hidden inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-emerald-200 bg-white px-3 py-2 font-semibold text-emerald-800 hover:bg-emerald-50">
          <MapIcon className="h-4 w-4" />View Route on Google Maps<ExternalLink className="h-3.5 w-3.5" />
        </a>}
      </div>
      {note && <p className="text-stone-500">{note}</p>}
    </section>
  )
}
