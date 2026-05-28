"use client"

import { useEffect } from "react"
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet"
import type { LatLngTuple } from "leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import type { MapSpot } from "./public-map"

// Fix default Leaflet marker icons in Next.js
// eslint-disable-next-line @typescript-eslint/no-require-imports
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

// Naawan, Misamis Oriental center
const NAAWAN_CENTER: LatLngTuple = [8.4674, 124.3503]

function createCategoryPin(color: string, selected: boolean) {
  const size = selected ? 36 : 28
  const border = selected ? "3px solid white" : "2px solid white"
  const shadow = selected
    ? "0 3px 10px rgba(0,0,0,0.4)"
    : "0 2px 4px rgba(0,0,0,0.3)"
  return L.divIcon({
    html: `<div style="
      background:${color};
      width:${size}px;height:${size}px;
      border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      border:${border};
      box-shadow:${shadow};
      transition:all 0.15s;
    ">
      <svg xmlns='http://www.w3.org/2000/svg' width='${selected ? 16 : 13}' height='${selected ? 16 : 13}' viewBox='0 0 24 24' fill='white'>
        <path d='M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z'/>
      </svg>
    </div>`,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  })
}

function AutoFit({ spots }: { spots: MapSpot[] }) {
  const map = useMap()
  useEffect(() => {
    if (spots.length === 0) {
      map.setView(NAAWAN_CENTER, 13)
      return
    }
    if (spots.length === 1) {
      map.setView([spots[0].lat, spots[0].lng], 15)
      return
    }
    const bounds = L.latLngBounds(spots.map((s) => [s.lat, s.lng] as LatLngTuple))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
  }, [map, spots])
  return null
}

interface LeafletPublicMapProps {
  spots: MapSpot[]
  selectedSpot: MapSpot | null
  userLocation: [number, number] | null
  onSelectSpot: (spot: MapSpot) => void
}

export default function LeafletPublicMap({
  spots,
  selectedSpot,
  userLocation,
  onSelectSpot,
}: LeafletPublicMapProps) {
  return (
    <MapContainer
      center={NAAWAN_CENTER}
      zoom={13}
      style={{ height: "100%", width: "100%", minHeight: "380px" }}
      scrollWheelZoom={false}
      className="z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <AutoFit spots={spots} />

      {/* User location */}
      {userLocation && (
        <>
          <Circle
            center={userLocation}
            radius={50}
            pathOptions={{ color: "#3B82F6", fillColor: "#3B82F6", fillOpacity: 0.3 }}
          />
          <Marker
            position={userLocation}
            icon={L.divIcon({
              html: `<div style="width:14px;height:14px;border-radius:50%;background:#3B82F6;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
              className: "",
              iconSize: [14, 14],
              iconAnchor: [7, 7],
            })}
          >
            <Popup><span className="text-sm font-medium">Your location</span></Popup>
          </Marker>
        </>
      )}

      {/* Destination pins */}
      {spots.map((spot) => {
        const color = spot.category?.color ?? "#059669"
        const isSelected = selectedSpot?.id === spot.id
        return (
          <Marker
            key={spot.id}
            position={[spot.lat, spot.lng]}
            icon={createCategoryPin(color, isSelected)}
            eventHandlers={{ click: () => onSelectSpot(spot) }}
            zIndexOffset={isSelected ? 1000 : 0}
          >
            <Popup>
              <div className="min-w-[160px]">
                <p className="font-bold text-sm text-stone-900">{spot.name}</p>
                {spot.category && (
                  <span
                    className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold text-white mt-1"
                    style={{ backgroundColor: spot.category.color }}
                  >
                    {spot.category.name}
                  </span>
                )}
                <p className="text-xs text-stone-500 mt-1 line-clamp-2">{spot.shortDesc}</p>
              </div>
            </Popup>
          </Marker>
        )
      })}
    </MapContainer>
  )
}
