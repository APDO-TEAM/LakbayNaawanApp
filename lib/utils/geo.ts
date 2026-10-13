// Naawan's actual municipal boundary, as the union of its 10 barangay
// polygons — sourced from the Philippine Statistics Authority's PSGC
// shapefiles via faeldon/philippines-json-maps
// (2023/geojson/municities/lowres/bgysubmuns-municity-1004320000.0.001.json,
// PSGC 1004320000 = Naawan, Misamis Oriental). This replaces an earlier
// circle-radius approximation: any radius wide enough to reach Naawan's own
// inland/mountain barangays from the coastal town center also reached far
// enough to include neighboring Manticao's town center (8.404°N, 124.287°E,
// ~4km away) and Initao's (8.499°N, 124.292°E) — a circle can't fit Naawan's
// actual elongated, coastline-hugging shape without either cutting off real
// Naawan area or bleeding into a neighboring town. A real polygon boundary
// doesn't have that tradeoff.
import naawanBoundaryData from "./naawan-boundary.json"

export const NAAWAN_CENTER = { lat: 8.4327, lng: 124.2919 }

// Bounding box of the barangay polygons above (with a small margin), used to
// bias a free-text geocoding search (Nominatim's viewbox) toward Naawan
// before running the precise point-in-polygon check on whatever it resolves
// to — the search bias is just an optimization, isWithinNaawan() is what
// actually decides in/out.
export const NAAWAN_VIEWBOX = { minLat: 8.37, maxLat: 8.47, minLng: 124.27, maxLng: 124.42 }

interface BoundaryFeature {
  geometry: { type: "Polygon"; coordinates: number[][][] }
  properties: { name: string }
}
const NAAWAN_BARANGAYS = (naawanBoundaryData as { features: BoundaryFeature[] }).features

// Same rings as above, converted from GeoJSON's [lng, lat] order to
// Leaflet's [lat, lng] order — for drawing the actual boundary on the map
// instead of the old approximated circle.
export const NAAWAN_BARANGAY_RINGS: [number, number][][] = NAAWAN_BARANGAYS.map((f) =>
  f.geometry.coordinates[0].map(([lng, lat]) => [lat, lng])
)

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

// Standard ray-casting point-in-polygon test. `ring` is a GeoJSON linear
// ring: [lng, lat] pairs, first ring of each barangay polygon is the outer
// boundary (these barangay shapes have no holes, so there's only ever one
// ring per polygon in practice, but this only uses ring[0] to be safe).
function pointInRing(lat: number, lng: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [lngI, latI] = ring[i]
    const [lngJ, latJ] = ring[j]
    const intersects =
      latI > lat !== latJ > lat &&
      lng < ((lngJ - lngI) * (lat - latI)) / (latJ - latI) + lngI
    if (intersects) inside = !inside
  }
  return inside
}

export function isWithinNaawan(lat: number, lng: number): boolean {
  return NAAWAN_BARANGAYS.some((feature) => pointInRing(lat, lng, feature.geometry.coordinates[0]))
}

/**
 * Which of Naawan's 10 official barangays a point falls within, using the
 * same PSGC polygon data as isWithinNaawan() — authoritative, and more
 * reliable for this than an external reverse-geocoder's "village"/"suburb"
 * tag, which is often missing or inconsistent for rural PH barangays.
 * Returns null for a point outside Naawan entirely.
 */
export function getBarangayAt(lat: number, lng: number): string | null {
  const match = NAAWAN_BARANGAYS.find((feature) => pointInRing(lat, lng, feature.geometry.coordinates[0]))
  return match?.properties.name ?? null
}

export const NAAWAN_BOUNDARY_ERROR =
  "⚠️ Selected location is outside Naawan. Please select a location within Naawan."
