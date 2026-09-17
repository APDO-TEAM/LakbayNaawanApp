"use client"

import { useRef, useState } from "react"
import { MapContainer, TileLayer, Marker, Polygon, useMapEvents, useMap } from "react-leaflet"
import type { LatLng } from "leaflet"
import "leaflet/dist/leaflet.css"
import L from "leaflet"
import { NAAWAN_CENTER, NAAWAN_BARANGAY_RINGS, isWithinNaawan, NAAWAN_BOUNDARY_ERROR } from "@/lib/utils/geo"

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

const NAAWAN_CENTER_TUPLE: [number, number] = [NAAWAN_CENTER.lat, NAAWAN_CENTER.lng]

interface LocationPickerMapProps {
  initialLat?: number
  initialLng?: number
  onPick: (lat: number, lng: number, label: string) => void
}

function PanToPin({ position }: { position: [number, number] }) {
  const map = useMap()
  map.panTo(position, { animate: true })
  return null
}

function ClickAndDragMarker({
  position,
  onMove,
}: {
  position: [number, number]
  onMove: (latlng: LatLng) => void
}) {
  const markerRef = useRef<L.Marker>(null)

  useMapEvents({
    click(e) {
      onMove(e.latlng)
    },
  })

  return (
    <Marker
      position={position}
      draggable
      ref={markerRef}
      eventHandlers={{
        dragend() {
          const m = markerRef.current
          if (m) onMove(m.getLatLng())
        },
      }}
    />
  )
}

export default function LocationPickerMap({ initialLat, initialLng, onPick }: LocationPickerMapProps) {
  const [pin, setPin] = useState<[number, number]>(
    initialLat && initialLng ? [initialLat, initialLng] : NAAWAN_CENTER_TUPLE
  )
  const [resolving, setResolving] = useState(false)
  const [pickedLabel, setPickedLabel] = useState<string | null>(null)
  const [outOfBounds, setOutOfBounds] = useState(false)

  async function resolveAndPick(latlng: LatLng) {
    const lat = latlng.lat
    const lng = latlng.lng
    setPin([lat, lng])

    if (!isWithinNaawan(lat, lng)) {
      setOutOfBounds(true)
      setPickedLabel(null)
      return
    }
    setOutOfBounds(false)
    setResolving(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "Accept-Language": "en" } }
      )
      const data = await res.json() as {
        display_name?: string
        address?: { village?: string; town?: string; city?: string; county?: string; state?: string; road?: string }
      }
      const addr = data.address
      const parts = addr
        ? [addr.road ?? addr.village ?? addr.town ?? addr.city, addr.county ?? addr.state].filter(Boolean)
        : []
      const label = parts.join(", ") || data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      setPickedLabel(label)
      onPick(lat, lng, label)
    } catch {
      const label = `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      setPickedLabel(label)
      onPick(lat, lng, label)
    }
    setResolving(false)
  }

  return (
    <div className="relative">
      <MapContainer
        center={pin}
        zoom={14}
        style={{ height: "340px", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {NAAWAN_BARANGAY_RINGS.map((ring, i) => (
          <Polygon
            key={i}
            positions={ring}
            pathOptions={{ color: "#059669", weight: 1.5, fillOpacity: 0.05 }}
          />
        ))}
        <PanToPin position={pin} />
        <ClickAndDragMarker
          position={pin}
          onMove={(latlng) => resolveAndPick(latlng)}
        />
      </MapContainer>

      {/* Address preview */}
      <div className="mt-2 min-h-[32px] flex items-center justify-center">
        {outOfBounds ? (
          <span className="text-xs text-amber-700 font-medium bg-amber-50 border border-amber-200 rounded-full px-3 py-1 text-center">
            {NAAWAN_BOUNDARY_ERROR}
          </span>
        ) : resolving ? (
          <span className="text-xs text-stone-500 animate-pulse">Getting address…</span>
        ) : pickedLabel ? (
          <span className="text-xs text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 truncate max-w-full">
            📍 {pickedLabel}
          </span>
        ) : (
          <span className="text-xs text-stone-400">Tap within the green boundary to set your starting point</span>
        )}
      </div>
    </div>
  )
}
