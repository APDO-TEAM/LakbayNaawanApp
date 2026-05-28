"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"
import Link from "next/link"
import {
  MapPin, Star, ExternalLink, Navigation, X, Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MapSpot {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  lat: number
  lng: number
  rating: number
  reviewCount: number
  address: string
  barangay: string | null
  googleMapsUrl: string | null
  category: { id: string; name: string; color: string } | null
}

export interface MapCategory {
  id: string
  name: string
  color: string
}

// ─── Inner map (no SSR) ──────────────────────────────────────────────────────

const LeafletMapInner = dynamic(() => import("./leaflet-public-map"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 min-h-[400px] bg-gradient-to-br from-teal-50 to-emerald-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-stone-400">
        <Layers className="h-10 w-10 animate-pulse" />
        <p className="text-sm font-medium">Loading map…</p>
      </div>
    </div>
  ),
})

// ─── Main public map component ───────────────────────────────────────────────

interface PublicMapProps {
  spots: MapSpot[]
  categories: MapCategory[]
}

export function PublicMap({ spots, categories }: PublicMapProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [selectedSpot, setSelectedSpot] = useState<MapSpot | null>(null)
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null)
  const [locating, setLocating] = useState(false)

  const filteredSpots = activeCategoryId
    ? spots.filter((s) => s.category?.id === activeCategoryId)
    : spots

  function handleLocate() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude])
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Filter bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-stone-100 bg-white overflow-x-auto shrink-0 no-scrollbar">
        <button
          onClick={() => setActiveCategoryId(null)}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-all shrink-0 border",
            !activeCategoryId
              ? "bg-stone-900 text-white border-stone-900"
              : "bg-white text-stone-700 border-stone-200 hover:border-stone-400"
          )}
        >
          <MapPin className="h-3.5 w-3.5" />
          All
          <span className={cn(
            "text-[10px] rounded-full px-1.5 py-0.5 font-bold",
            !activeCategoryId ? "bg-white/20 text-white" : "bg-stone-100 text-stone-500"
          )}>
            {spots.length}
          </span>
        </button>

        {categories.map((cat) => {
          const count = spots.filter((s) => s.category?.id === cat.id).length
          const active = activeCategoryId === cat.id
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryId(active ? null : cat.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-all shrink-0 border",
                active
                  ? "text-white border-transparent"
                  : "bg-white text-stone-700 border-stone-200 hover:border-stone-300"
              )}
              style={active ? { backgroundColor: cat.color, borderColor: cat.color } : {}}
            >
              {cat.name}
              <span className={cn(
                "text-[10px] rounded-full px-1.5 py-0.5 font-bold",
                active ? "bg-white/20 text-white" : "bg-stone-100 text-stone-500"
              )}>
                {count}
              </span>
            </button>
          )
        })}

        <div className="ml-auto shrink-0">
          <button
            onClick={handleLocate}
            disabled={locating}
            className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Navigation className={cn("h-3.5 w-3.5", locating && "animate-spin")} />
            {locating ? "Locating…" : "My Location"}
          </button>
        </div>
      </div>

      {/* Map + sidebar */}
      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        {/* Map */}
        <div className="relative flex-1 min-h-[380px] lg:min-h-0">
          <LeafletMapInner
            spots={filteredSpots}
            selectedSpot={selectedSpot}
            userLocation={userLocation}
            onSelectSpot={setSelectedSpot}
          />

          {/* Spot count badge */}
          <div className="absolute bottom-4 left-4 z-[400] rounded-xl border border-stone-200 bg-white/95 shadow-md px-3 py-1.5 text-xs font-semibold text-stone-600 backdrop-blur-sm">
            {filteredSpots.length} destination{filteredSpots.length !== 1 ? "s" : ""}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-stone-100 bg-white flex flex-col max-h-[420px] lg:max-h-none">
          {selectedSpot ? (
            // Selected spot detail panel
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 shrink-0">
                <p className="text-sm font-bold text-stone-900 truncate pr-2">{selectedSpot.name}</p>
                <button
                  onClick={() => setSelectedSpot(null)}
                  className="shrink-0 text-stone-400 hover:text-stone-600 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {/* Cover image */}
                <div className="relative h-44 bg-stone-100">
                  {selectedSpot.coverImage ? (
                    <Image
                      src={selectedSpot.coverImage}
                      alt={selectedSpot.name}
                      fill
                      className="object-cover"
                      sizes="320px"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 flex items-center justify-center"
                      style={{ backgroundColor: (selectedSpot.category?.color ?? "#10b981") + "22" }}
                    >
                      <MapPin
                        className="h-12 w-12 opacity-20"
                        style={{ color: selectedSpot.category?.color ?? "#10b981" }}
                      />
                    </div>
                  )}
                  {selectedSpot.category && (
                    <div className="absolute bottom-3 left-3">
                      <span
                        className="rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
                        style={{ backgroundColor: selectedSpot.category.color }}
                      >
                        {selectedSpot.category.name}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="font-bold text-stone-900 text-base leading-tight">{selectedSpot.name}</h3>
                    <p className="text-xs text-stone-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {selectedSpot.barangay ? `${selectedSpot.barangay}, ` : ""}Naawan
                    </p>
                  </div>

                  {selectedSpot.rating > 0 && (
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span className="text-sm font-bold text-stone-800">{selectedSpot.rating.toFixed(1)}</span>
                      <span className="text-xs text-stone-400">({selectedSpot.reviewCount} reviews)</span>
                    </div>
                  )}

                  <p className="text-sm text-stone-600 leading-relaxed">{selectedSpot.shortDesc}</p>

                  <div className="flex flex-col gap-2 pt-1">
                    <Button asChild className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-9 text-sm">
                      <Link href={`/destinations/${selectedSpot.slug}`}>
                        View Destination
                        <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    {selectedSpot.googleMapsUrl && (
                      <Button asChild variant="outline" className="w-full rounded-xl h-9 text-sm">
                        <a href={selectedSpot.googleMapsUrl} target="_blank" rel="noopener noreferrer">
                          <Navigation className="mr-1.5 h-3.5 w-3.5" />
                          Open in Google Maps
                        </a>
                      </Button>
                    )}
                    {!selectedSpot.googleMapsUrl && (
                      <Button asChild variant="outline" className="w-full rounded-xl h-9 text-sm">
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${selectedSpot.lat},${selectedSpot.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Navigation className="mr-1.5 h-3.5 w-3.5" />
                          Get Directions
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // Spots list
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 shrink-0">
                <div>
                  <p className="text-sm font-bold text-stone-900">Destinations</p>
                  <p className="text-xs text-stone-400">{filteredSpots.length} spots across Naawan</p>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
                {filteredSpots.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-stone-400 p-6">
                    <MapPin className="h-8 w-8 mb-2 opacity-40" />
                    <p className="text-sm font-medium">No spots in this category</p>
                  </div>
                ) : (
                  filteredSpots.map((spot) => (
                    <button
                      key={spot.id}
                      onClick={() => setSelectedSpot(spot)}
                      className="w-full flex items-start gap-3 p-4 text-left hover:bg-stone-50 transition-colors"
                    >
                      <div
                        className="relative h-14 w-14 shrink-0 rounded-xl overflow-hidden"
                        style={{ backgroundColor: (spot.category?.color ?? "#10b981") + "22" }}
                      >
                        {spot.coverImage ? (
                          <Image src={spot.coverImage} alt={spot.name} fill className="object-cover" sizes="56px" />
                        ) : (
                          <MapPin
                            className="absolute inset-0 m-auto h-6 w-6 opacity-30"
                            style={{ color: spot.category?.color ?? "#10b981" }}
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-stone-900 truncate">{spot.name}</p>
                        {spot.category && (
                          <span
                            className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold text-white mt-0.5"
                            style={{ backgroundColor: spot.category.color }}
                          >
                            {spot.category.name}
                          </span>
                        )}
                        <p className="text-xs text-stone-500 mt-1 line-clamp-2">{spot.shortDesc}</p>
                        {spot.rating > 0 && (
                          <div className="flex items-center gap-1 mt-1">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            <span className="text-xs font-semibold text-stone-700">{spot.rating.toFixed(1)}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
