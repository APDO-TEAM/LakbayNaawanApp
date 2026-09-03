// Naawan, Misamis Oriental doesn't have a precise municipal boundary polygon
// available in this project, so "within Naawan" is approximated as a radius
// around the town center — generous enough to cover the municipality's actual
// extent without needing a GeoJSON boundary we don't have a reliable source for.
// NOTE: the center sits at the coastal poblacion, so the seaward half of the
// circle is wasted over water — the radius has to be generous enough that the
// landward half still reaches Naawan's inland/mountain barangays (real
// destinations like Mount Naawan Trail, Linggang Falls sit well inland).
// A tighter radius (previously 8km) was confirmed rejecting valid in-Naawan
// points near the Initao boundary, so this errs toward being permissive
// rather than wrongly blocking legitimate starting points.
export const NAAWAN_CENTER = { lat: 8.4833, lng: 124.3667 }
export const NAAWAN_RADIUS_KM = 15

export interface NaawanPreset {
  id: string
  label: string
  lat: number
  lng: number
}

export const NAAWAN_PRESET_LOCATIONS: NaawanPreset[] = [
  { id: "bus-terminal", label: "Naawan Bus Terminal", lat: 8.4838, lng: 124.3671 },
  { id: "municipal-hall", label: "Naawan Municipal Hall", lat: 8.4833, lng: 124.3667 },
]

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function isWithinNaawan(lat: number, lng: number): boolean {
  return haversineKm(lat, lng, NAAWAN_CENTER.lat, NAAWAN_CENTER.lng) <= NAAWAN_RADIUS_KM
}

export const NAAWAN_BOUNDARY_ERROR =
  "Starting point is limited to Naawan only. Please select a location within Naawan, Misamis Oriental."
