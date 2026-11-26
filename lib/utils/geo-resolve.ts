import { getBarangayAt, isWithinNaawan } from "@/lib/utils/geo"
import { normalizePurok } from "@/lib/utils/naawan-address"

export interface ResolvedLocation {
  /** Street/landmark-level detail, if the reverse-geocoder returned one — e.g. "Paulino Ong Street". */
  street: string | null
  /** Naawan's official barangay name, from Naawan's own PSGC boundary data — authoritative, not geocoder-dependent. */
  barangay: string | null
  /** #329: the Purok, when the map knows it (OpenStreetMap hamlet/neighbourhood named "Purok …") */
  purok?: string | null
  /** A ready-to-use full address line, e.g. "Paulino Ong Street, Brgy. Poblacion, Naawan, Misamis Oriental". */
  address: string
}

/** Reverse-geocodes a pin into a short label and a Naawan address (barangay from Naawan's own boundaries). */
export async function resolveLocation(lat: number, lng: number): Promise<{ label: string; resolved: ResolvedLocation }> {
  const barangay = getBarangayAt(lat, lng)
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`, { headers: { "Accept-Language": "en" } })
    const data = (await res.json()) as {
      display_name?: string
      address?: { village?: string; town?: string; city?: string; county?: string; state?: string; road?: string; hamlet?: string; neighbourhood?: string; quarter?: string; suburb?: string; isolated_dwelling?: string }
    }
    const addr = data.address
    const street = addr?.road ?? null
    const purokTag = [addr?.hamlet, addr?.neighbourhood, addr?.quarter, addr?.suburb, addr?.isolated_dwelling].find((v) => v && /\b(purok|prk)\b/i.test(v))
    const purok = purokTag ? normalizePurok(purokTag) : null
    const parts = addr ? [street ?? addr.village ?? addr.town ?? addr.city, addr.county ?? addr.state].filter(Boolean) : []
    const label = parts.join(", ") || data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
    const address = [street, barangay ? `Brgy. ${barangay}` : null, "Naawan, Misamis Oriental"].filter(Boolean).join(", ")
    return { label, resolved: { street, barangay, address, purok } }
  } catch {
    const address = [barangay ? `Brgy. ${barangay}` : null, "Naawan, Misamis Oriental"].filter(Boolean).join(", ")
    return { label: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, resolved: { street: null, barangay, address } }
  }
}

/** Forward-geocodes a place name within Naawan; null when nothing inside Naawan matches. */
export async function searchNaawan(query: string): Promise<{ lat: number; lng: number } | null> {
  const q = encodeURIComponent(`${query}, Naawan, Misamis Oriental`)
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=5`, { headers: { "Accept-Language": "en" } })
    const hits = (await res.json()) as { lat: string; lon: string }[]
    const hit = hits.map((h) => ({ lat: Number(h.lat), lng: Number(h.lon) })).find((h) => isWithinNaawan(h.lat, h.lng))
    return hit ?? null
  } catch {
    return null
  }
}
