"use client"

import { ChevronDown, Navigation } from "lucide-react"
import { TravelGuideCard } from "@/components/features/travel-guide/travel-guide-card"
import { legGuide } from "@/components/features/travel-guide/leg-guide"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

// How to Get There (#162 §7) as a row inside the destination card (#214); the guide itself is legGuide (#238)
export function HowToGetThere({ stop, hasOwnVehicle, defaultOpen = false }: { stop: GeneratedStop; hasOwnVehicle?: boolean; defaultOpen?: boolean }) {
  const g = legGuide(stop, hasOwnVehicle)
  // A row inside the destination card (#214): the ride, its fare status, short directions and the map
  return (
    <details className="group/how" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold text-stone-800 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2"><Navigation className="h-4 w-4 text-stone-500" />How to Get There</span>
        <ChevronDown className="h-4 w-4 text-stone-400 transition group-open/how:rotate-180" />
      </summary>
      <TravelGuideCard className="mx-3 mb-3" label={g.label} ride={g.ride} km={g.km} minutes={g.minutes} fare={g.fare} registered={g.registered} steps={g.steps} mapsUrl={g.mapsUrl} note={g.note} />
    </details>
  )
}
