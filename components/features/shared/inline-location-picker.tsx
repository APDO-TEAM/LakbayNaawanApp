"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { Loader2, Search, LocateFixed, Info } from "lucide-react"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR } from "@/lib/utils/geo"
import { resolveLocation, searchNaawan, type ResolvedLocation } from "@/lib/utils/geo-resolve"

const LocationPickerMap = dynamic(() => import("@/components/features/itinerary/location-picker-map"), {
  ssr: false,
  loading: () => <div className="flex h-[240px] w-full items-center justify-center rounded-xl bg-stone-100"><Loader2 className="h-5 w-5 animate-spin text-stone-400" /></div>,
})

/**
 * Location map right inside the form — search, click/drag the pin, or use GPS;
 * latitude/longitude (and address/barangay) fill in automatically
 * (Revision Report v2 §6.1/6.2 concept).
 */
export function InlineLocationPicker({
  lat,
  lng,
  onPick,
}: {
  lat: number | null | undefined
  lng: number | null | undefined
  onPick: (lat: number, lng: number, resolved: ResolvedLocation) => void
}) {
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  // Remount the map on a search/GPS jump so it re-centres on the new pin.
  const [mapKey, setMapKey] = useState(0)

  async function jump(to: { lat: number; lng: number }) {
    const { resolved } = await resolveLocation(to.lat, to.lng)
    onPick(to.lat, to.lng, resolved)
    setMapKey((k) => k + 1)
  }

  async function search() {
    if (!query.trim()) return
    setBusy(true)
    setMessage(null)
    const hit = await searchNaawan(query.trim())
    if (hit) await jump(hit)
    else setMessage("No place in Naawan matched — click the map to set the location.")
    setBusy(false)
  }

  function locate() {
    if (!navigator.geolocation) return
    setBusy(true)
    setMessage(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const to = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        if (isWithinNaawan(to.lat, to.lng)) await jump(to)
        else setMessage(NAAWAN_BOUNDARY_ERROR)
        setBusy(false)
      },
      () => { setMessage("Couldn't get your location — click the map instead."); setBusy(false) },
      { timeout: 8000 }
    )
  }

  return (
    <div className="space-y-2" aria-label="Location map">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search() } }}
          placeholder="Search and select location on map"
          aria-label="Search location on map"
          className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {busy && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-stone-400" />}
      </div>
      <div className="relative overflow-hidden rounded-xl border border-stone-200">
        <LocationPickerMap key={mapKey} height={240} initialLat={lat ?? undefined} initialLng={lng ?? undefined}
          onPick={(pLat, pLng, _label, resolved) => resolved && onPick(pLat, pLng, resolved)} />
        <button type="button" onClick={locate} aria-label="Use my current location"
          className="absolute right-3 top-3 z-[1000] flex h-9 w-9 items-center justify-center rounded-lg bg-white text-stone-700 shadow-md hover:text-emerald-700">
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
        <Info className="h-4 w-4 shrink-0 text-emerald-600" />
        {message ?? "Click on the map to set the exact location. Latitude and longitude will be saved automatically."}
      </p>
    </div>
  )
}
