// Naawan, Misamis Oriental doesn't have a precise municipal boundary polygon
// available in this project, so "within Naawan" is approximated as a radius
// around the town center instead of a real GeoJSON boundary.
//
// The center below is Barangay Poblacion, Naawan per PhilAtlas
// (https://www.philatlas.com/mindanao/r10/misamis-oriental/naawan/poblacion.html),
// cross-checked against Naawan's town coordinates on Wikipedia (8.4333°N
// 124.3°E). An earlier guessed center (8.4833, 124.3667) was off by ~10km —
// closer to neighboring Initao's own poblacion (8.4992, 124.2919, ~7.5km from
// here) than to Naawan's — which is exactly why real Naawan points near that
// side were being rejected as "outside the boundary". With the center now
// correct, the radius is deliberately more moderate than before (was
// over-inflated to 15km purely to compensate for the wrong center): wide
// enough to reach Naawan's inland/mountain barangays (e.g. Mount Naawan
// Trail, Linggang Falls) from this coastal point, but tight enough not to
// swallow all of Initao's town proper, which sits just ~7.5km away.
export const NAAWAN_CENTER = { lat: 8.4327, lng: 124.2919 }
export const NAAWAN_RADIUS_KM = 10

export interface NaawanPreset {
  id: string
  label: string
  lat: number
  lng: number
}

// Precise building-level coordinates for these two landmarks aren't available
// from the sources above, so both are pinned at/near the Poblacion center —
// where the actual municipal hall and town proper (including the terminal)
// sit — rather than guessed at a distance.
export const NAAWAN_PRESET_LOCATIONS: NaawanPreset[] = [
  { id: "bus-terminal", label: "Naawan Bus Terminal", lat: 8.4335, lng: 124.2925 },
  { id: "municipal-hall", label: "Naawan Municipal Hall", lat: 8.4327, lng: 124.2919 },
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
