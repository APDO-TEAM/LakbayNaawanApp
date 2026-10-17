"use client"

import { useEffect } from "react"
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import L from "leaflet"
import type { StayPin } from "./stay-map"

function FitBounds({ pins }: { pins: StayPin[] }) {
  const map = useMap()
  useEffect(() => {
    if (pins.length > 1) map.fitBounds(pins.map((p) => [p.lat, p.lng] as [number, number]), { padding: [60, 60], maxZoom: 15 })
  }, [map, pins])
  return null
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// A red pin with a white "Name / ₱X per night" label, like the Stay concept (Revision Report v2 §6.3).
function pinIcon(p: StayPin) {
  return L.divIcon({
    className: "",
    iconSize: [0, 0],
    html: `<div style="position:relative;transform:translate(-12px,-30px);display:flex;align-items:flex-start;gap:4px">
      <svg width="24" height="30" viewBox="0 0 24 30" style="max-width:none;flex-shrink:0"><path d="M12 0C5.4 0 0 5.2 0 11.6 0 20.3 12 30 12 30s12-9.7 12-18.4C24 5.2 18.6 0 12 0z" fill="#ef4444"/><circle cx="12" cy="11.5" r="4.5" fill="#fff"/></svg>
      <div style="background:#fff;border-radius:10px;box-shadow:0 2px 8px rgba(0,0,0,.18);padding:4px 8px;white-space:nowrap;font:600 11px system-ui">
        ${escape(p.name)}${p.price ? `<div style="color:#047857;font-weight:700">${escape(p.price)} <span style="font-weight:500">/ night</span></div>` : ""}
      </div></div>`,
  })
}

export default function StayMapInner({ pins }: { pins: StayPin[] }) {
  const center: [number, number] = pins[0] ? [pins[0].lat, pins[0].lng] : [8.43, 124.29]
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom={false} className="h-full w-full">
      <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitBounds pins={pins} />
      {pins.map((p) => (
        <Marker key={p.slug} position={[p.lat, p.lng]} icon={pinIcon(p)} title={p.name}
          eventHandlers={{ click: () => { window.location.href = `/accommodations/${p.slug}` } }} />
      ))}
    </MapContainer>
  )
}
