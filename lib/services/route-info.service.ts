/**
 * Road distance and driving time between two places from the map's routing service (#239):
 * OpenStreetMap's OSRM. Nothing is estimated here — when the service can't be reached or finds no
 * road route, the result is null and the page says "Route Information Unavailable".
 * Results are cached for a week (the same two places give the same road route).
 */
export type RouteInfo = { km: number; minutes: number }

const OSRM = "https://router.project-osrm.org/route/v1/driving"

export async function getRouteInfo(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<RouteInfo | null> {
  const url = `${OSRM}/${from.lng.toFixed(6)},${from.lat.toFixed(6)};${to.lng.toFixed(6)},${to.lat.toFixed(6)}?overview=false`
  try {
    const res = await fetch(url, { next: { revalidate: 7 * 24 * 3600 }, signal: AbortSignal.timeout(5000), headers: { "User-Agent": "LakbayNaawan/1.0" } })
    if (!res.ok) return null
    const body = (await res.json()) as { code?: string; routes?: { distance: number; duration: number }[] }
    const r = body.code === "Ok" ? body.routes?.[0] : undefined
    if (!r) return null
    return { km: Math.round(r.distance / 100) / 10, minutes: Math.max(1, Math.round(r.duration / 60)) }
  } catch {
    return null
  }
}
