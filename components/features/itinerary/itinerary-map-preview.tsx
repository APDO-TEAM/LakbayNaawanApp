"use client"

import dynamic from "next/dynamic"
import { Loader2, MapPin } from "lucide-react"

interface MapStop {
  name: string
  lat: number
  lng: number
  order: number
  dayNumber: number
  color?: string
}

interface ItineraryMapPreviewProps {
  stops: MapStop[]
  className?: string
}

// Dynamically load the actual map to avoid SSR issues with Leaflet
const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-stone-100">
      <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
    </div>
  ),
})

export function ItineraryMapPreview({ stops, className }: ItineraryMapPreviewProps) {
  const validStops = stops.filter((s: MapStop) => s.lat !== 0 && s.lng !== 0)

  if (validStops.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center bg-stone-100 rounded-2xl p-8 text-stone-400 ${className ?? ""}`}>
        <MapPin className="h-8 w-8 mb-2" />
        <p className="text-sm">No location data available for map preview</p>
      </div>
    )
  }

  return (
    <div className={`rounded-2xl overflow-hidden border border-stone-200 ${className ?? ""}`}>
      <LeafletMap stops={validStops} />
    </div>
  )
}
