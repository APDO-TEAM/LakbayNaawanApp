"use client"

import { ChevronDown, Navigation } from "lucide-react"
import { TravelGuideCard } from "@/components/features/travel-guide/travel-guide-card"
import { legGuide } from "@/components/features/travel-guide/leg-guide"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

/** #378: How to Get There and Activities are full-width, light green expandable buttons with an arrow */
export const EXPAND_BUTTON = "flex w-full cursor-pointer list-none items-center justify-between gap-2 rounded-xl bg-[#E8F5EE] px-4 py-3 text-sm font-semibold text-[#115C35] transition-colors hover:bg-[#d6efe0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#115C35] [&::-webkit-details-marker]:hidden"

// How to Get There (#162 §7) as a row inside the destination card (#214); the guide itself is legGuide (#238)
export function HowToGetThere({ stop, hasOwnVehicle, defaultOpen = false }: { stop: GeneratedStop; hasOwnVehicle?: boolean; defaultOpen?: boolean }) {
  const g = legGuide(stop, hasOwnVehicle)
  // A row inside the destination card (#214): the ride, its fare status, short directions and the map
  return (
    <details className="group/how" open={defaultOpen}>
      <summary className={EXPAND_BUTTON}>
        <span className="flex items-center gap-2"><Navigation className="h-4 w-4" />How to Get There</span>
        <ChevronDown aria-hidden className="h-5 w-5 transition-transform group-open/how:rotate-180" />
      </summary>
      <TravelGuideCard className="mt-2" label={g.label} ride={g.ride} km={g.km} minutes={g.minutes} fare={g.fare} registered={g.registered} steps={g.steps} mapsUrl={g.mapsUrl} note={g.note} />
    </details>
  )
}
