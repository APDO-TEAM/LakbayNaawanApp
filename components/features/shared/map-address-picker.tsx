"use client"

import { useState } from "react"
import { MapPin } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { InlineLocationPicker } from "@/components/features/shared/inline-location-picker"
import { NAAWAN_BARANGAY_NAMES } from "@/lib/utils/geo"
import { composeAddress, NAAWAN_MUNICIPALITY, NAAWAN_PROVINCE, normalizePurok, purokOf } from "@/lib/utils/naawan-address"

export interface MapAddress {
  lat: number | null
  lng: number | null
  /** The full address line, e.g. "Purok 4, Brgy. Maputi, Naawan, Misamis Oriental" */
  address: string
  barangay: string
}

/**
 * #329: pin the exact spot on the map (inside Naawan only) and the address fills itself in — Purok (when
 * the map knows it), Barangay, Municipality, Province, latitude and longitude — and updates whenever the
 * pin moves. The Purok and Barangay can be corrected or completed by hand. One picker for every
 * establishment form (registration, Admin and Manager).
 */
export function MapAddressPicker({ value, onChange, addressError, locationError }: {
  value: MapAddress
  onChange: (next: MapAddress) => void
  addressError?: string
  locationError?: string
}) {
  const [purok, setPurok] = useState(() => purokOf(value.address))
  const barangays = value.barangay && !NAAWAN_BARANGAY_NAMES.includes(value.barangay) ? [value.barangay, ...NAAWAN_BARANGAY_NAMES] : NAAWAN_BARANGAY_NAMES

  const emit = (next: Partial<MapAddress> & { purok?: string }) => {
    const p = next.purok ?? purok
    const b = next.barangay ?? value.barangay
    onChange({ lat: next.lat ?? value.lat, lng: next.lng ?? value.lng, barangay: b, address: composeAddress({ purok: p, barangay: b }) })
  }

  return (
    <section aria-label="Location and address" className="space-y-3">
      <InlineLocationPicker
        lat={value.lat}
        lng={value.lng}
        onPick={(lat, lng, resolved) => {
          // A new pin updates the address; a Purok the map doesn't know stays as typed
          const p = resolved.purok ?? purok
          setPurok(p)
          emit({ lat, lng, barangay: resolved.barangay ?? "", purok: p })
        }}
      />
      {locationError && <p className="text-xs text-red-600">{locationError}</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="purok">Purok <span className="font-normal text-stone-400">(fill in or correct)</span></Label>
          <Input id="purok" placeholder="e.g. Purok 4" value={purok}
            onChange={(e) => { setPurok(e.target.value); emit({ purok: e.target.value }) }}
            onBlur={() => { const p = normalizePurok(purok); if (p !== purok) { setPurok(p); emit({ purok: p }) } }} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="barangay">Barangay</Label>
          <select id="barangay" value={value.barangay} onChange={(e) => emit({ barangay: e.target.value })}
            className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
            <option value="">Select barangay</option>
            {barangays.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="municipality">Municipality</Label>
          <Input id="municipality" value={NAAWAN_MUNICIPALITY} readOnly className="bg-stone-50 text-stone-600" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="province">Province</Label>
          <Input id="province" value={NAAWAN_PROVINCE} readOnly className="bg-stone-50 text-stone-600" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="latitude">Latitude</Label>
          <Input id="latitude" value={value.lat != null ? value.lat.toFixed(6) : ""} placeholder="Set by the map pin" readOnly className="bg-stone-50 text-stone-600" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="longitude">Longitude</Label>
          <Input id="longitude" value={value.lng != null ? value.lng.toFixed(6) : ""} placeholder="Set by the map pin" readOnly className="bg-stone-50 text-stone-600" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address">Complete Address</Label>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
          <Input id="address" value={value.address} readOnly placeholder="Pin the location on the map" className="bg-stone-50 pl-9 font-medium text-stone-800" />
        </div>
        <p className="text-xs text-stone-500">Filled in from the map and the fields above.</p>
        {addressError && <p className="text-xs text-red-600">{addressError}</p>}
      </div>
    </section>
  )
}
