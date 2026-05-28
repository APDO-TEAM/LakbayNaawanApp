"use client"

import { useEffect } from "react"
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet"
import type { LatLngTuple } from "leaflet"
import "leaflet/dist/leaflet.css"

// Fix default icon in Next.js
import L from "leaflet"
// eslint-disable-next-line @typescript-eslint/no-require-imports
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

interface MapStop {
  name: string
  lat: number
  lng: number
  order: number
  dayNumber: number
  color?: string
}

function AutoBounds({ positions }: { positions: LatLngTuple[] }) {
  const map = useMap()
  useEffect(() => {
    if (positions.length > 0) {
      map.fitBounds(positions, { padding: [32, 32] })
    }
  }, [map, positions])
  return null
}

export default function LeafletMap({ stops }: { stops: MapStop[] }) {
  const positions = stops.map((s) => [s.lat, s.lng] as LatLngTuple)
  const center = positions[0] ?? ([8.47, 124.35] as LatLngTuple)

  // Create numbered markers
  function createNumberedIcon(order: number, color: string) {
    return L.divIcon({
      html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:13px;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);">${order}</div>`,
      className: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    })
  }

  return (
    <MapContainer
      center={center}
      zoom={13}
      style={{ height: "360px", width: "100%" }}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <AutoBounds positions={positions} />

      {/* Route line */}
      {positions.length > 1 && (
        <Polyline
          positions={positions}
          color="#059669"
          weight={3}
          opacity={0.7}
          dashArray="6, 4"
        />
      )}

      {/* Markers */}
      {stops.map((stop) => (
        <Marker
          key={stop.order}
          position={[stop.lat, stop.lng] as LatLngTuple}
          icon={createNumberedIcon(stop.order, stop.color ?? "#059669")}
        >
          <Popup>
            <div className="text-sm">
              <p className="font-semibold">{stop.name}</p>
              <p className="text-stone-500 text-xs">Day {stop.dayNumber} · Stop {stop.order}</p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
