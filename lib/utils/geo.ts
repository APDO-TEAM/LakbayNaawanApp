// Naawan's actual municipal boundary, as the union of its 10 barangay
// polygons — sourced from the Philippine Statistics Authority's PSGC
// shapefiles via faeldon/philippines-json-maps
// (2023/geojson/municities/hires/bgysubmuns-municity-1004320000.0.1.json,
// PSGC 1004320000 = Naawan, Misamis Oriental). This replaces an earlier
// circle-radius approximation: any radius wide enough to reach Naawan's own
// inland/mountain barangays from the coastal town center also reached far
// enough to include neighboring Manticao's town center (8.404°N, 124.287°E,
// ~4km away) and Initao's (8.499°N, 124.292°E) — a circle can't fit Naawan's
// actual elongated, coastline-hugging shape without either cutting off real
// Naawan area or bleeding into a neighboring town. A real polygon boundary
// doesn't have that tradeoff.
//
// It must be the hires file: the lowres one (used until Revision Report v3 §5)
// simplified Linangkayan — a multi-part barangay — down to one small triangle,
// so most of Linangkayan was wrongly treated as outside Naawan.
import naawanBoundaryData from "./naawan-boundary.json"

export const NAAWAN_CENTER = { lat: 8.4327, lng: 124.2919 }

// Bounding box of the barangay polygons above (with a small margin), used to
// bias a free-text geocoding search (Nominatim's viewbox) toward Naawan
// before running the precise point-in-polygon check on whatever it resolves
// to — the search bias is just an optimization, isWithinNaawan() is what
// actually decides in/out.
export const NAAWAN_VIEWBOX = { minLat: 8.37, maxLat: 8.47, minLng: 124.27, maxLng: 124.42 }

interface BoundaryFeature {
  // Every barangay is stored as a MultiPolygon (Linangkayan has several parts)
  geometry: { type: "MultiPolygon"; coordinates: number[][][][] }
  properties: { name: string; psgc: number }
}
const NAAWAN_BARANGAYS = (naawanBoundaryData as { features: BoundaryFeature[] }).features

// Same rings as above, converted from GeoJSON's [lng, lat] order to
// Leaflet's [lat, lng] order — for drawing the actual boundary on the map
// instead of the old approximated circle.
export const NAAWAN_BARANGAY_RINGS: [number, number][][] = NAAWAN_BARANGAYS.flatMap((f) =>
  f.geometry.coordinates.map((polygon) => polygon[0].map(([lng, lat]) => [lat, lng] as [number, number]))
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

// A point is in a barangay when it's inside any of its parts (outer ring, minus holes).
function inFeature(lat: number, lng: number, feature: BoundaryFeature): boolean {
  return feature.geometry.coordinates.some(
    ([outer, ...holes]) => pointInRing(lat, lng, outer) && !holes.some((h) => pointInRing(lat, lng, h))
  )
}

// The PSA shapes are simplified, so their edges sit a little inside the real
// border (e.g. the shoreline boulevard is ~30 m "outside"). A point this close
// to a barangay edge still counts as that barangay. Neighbouring Manticao's
// town center is ~635 m out, so this doesn't let other towns in.
export const NAAWAN_EDGE_TOLERANCE_KM = 0.2

function distanceToFeatureKm(lat: number, lng: number, feature: BoundaryFeature): number {
  const k = Math.cos((lat * Math.PI) / 180) // degrees of longitude are shorter here
  let best = Infinity
  for (const [outer] of feature.geometry.coordinates) {
    for (let i = 0; i < outer.length - 1; i++) {
      const [ax, ay] = [outer[i][0] * k, outer[i][1]]
      const [bx, by] = [outer[i + 1][0] * k, outer[i + 1][1]]
      const [px, py] = [lng * k, lat]
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1
      const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2))
      best = Math.min(best, haversineKm(lat, lng, ay + t * (by - ay), (ax + t * (bx - ax)) / k))
    }
  }
  return best
}

/** The barangay containing the point, or else the nearest one within the edge tolerance. */
function barangayFeatureAt(lat: number, lng: number): BoundaryFeature | null {
  const inside = NAAWAN_BARANGAYS.find((feature) => inFeature(lat, lng, feature))
  if (inside) return inside
  let nearest: BoundaryFeature | null = null
  let best = NAAWAN_EDGE_TOLERANCE_KM
  for (const feature of NAAWAN_BARANGAYS) {
    const d = distanceToFeatureKm(lat, lng, feature)
    if (d <= best) { best = d; nearest = feature }
  }
  return nearest
}

export function isWithinNaawan(lat: number, lng: number): boolean {
  return barangayFeatureAt(lat, lng) !== null
}

/**
 * Which of Naawan's 10 official barangays a point falls within, using the
 * same PSGC polygon data as isWithinNaawan() — authoritative, and more
 * reliable for this than an external reverse-geocoder's "village"/"suburb"
 * tag, which is often missing or inconsistent for rural PH barangays.
 * Returns null for a point outside Naawan entirely.
 */
export function getBarangayAt(lat: number, lng: number): string | null {
  const match = barangayFeatureAt(lat, lng)
  return match?.properties.name ?? null
}

/** Naawan's barangays, A–Z (from the PSGC boundaries) */
export const NAAWAN_BARANGAY_NAMES: string[] = [...new Set(NAAWAN_BARANGAYS.map((f) => f.properties.name))].sort((a, b) => a.localeCompare(b))

export const NAAWAN_BOUNDARY_ERROR =
  "⚠️ Selected location is outside Naawan. Please select a location within Naawan."
