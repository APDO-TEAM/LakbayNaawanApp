"use client"

import { useEffect, useRef, useState } from "react"
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet"
import type { LatLng } from "leaflet"
import "leaflet/dist/leaflet.css"
import L from "leaflet"

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

const NAAWAN_CENTER: [number, number] = [8.4833, 124.3667]

interface LocationPickerMapProps {
  initialLat?: number
  initialLng?: number
  onPick: (lat: number, lng: number, label: string) => void
}

function DraggableMarker({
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
    initialLat && initialLng ? [initialLat, initialLng] : NAAWAN_CENTER
  )
  const [resolving, setResolving] = useState(false)

  async function resolveAndPick(latlng: LatLng) {
    const lat = latlng.lat
    const lng = latlng.lng
    setPin([lat, lng])
    setResolving(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "Accept-Language": "en" } }
      )
      const data = await res.json() as {
        display_name?: string
        address?: { village?: string; town?: string; city?: string; county?: string; state?: string }
      }
      const addr = data.address
      const label = addr
        ? [addr.village ?? addr.town ?? addr.city, addr.county ?? addr.state].filter(Boolean).join(", ") || data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
        : data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      onPick(lat, lng, label)
    } catch {
      onPick(lat, lng, `${lat.toFixed(5)}, ${lng.toFixed(5)}`)
    }
    setResolving(false)
  }

  return (
    <div className="relative">
      <MapContainer
        center={pin}
        zoom={13}
        style={{ height: "380px", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <DraggableMarker
          position={pin}
          onMove={(latlng) => resolveAndPick(latlng)}
        />
      </MapContainer>
      {resolving && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/90 text-xs text-stone-600 px-3 py-1.5 rounded-full shadow-md border border-stone-200">
          Getting address…
        </div>
      )}
      <p className="text-center text-xs text-stone-500 mt-2">
        Tap anywhere on the map or drag the pin to set your starting point
      </p>
    </div>
  )
}
