/**
 * #329: an establishment's address, built from its parts — Purok, Barangay, Municipality and Province —
 * so the map fills it in and the visitor only corrects or completes it (usually the Purok).
 * Stored in the existing `address` (full line) and `barangay` fields; no schema change.
 */
export const NAAWAN_MUNICIPALITY = "Naawan"
export const NAAWAN_PROVINCE = "Misamis Oriental"

export interface AddressParts {
  purok: string
  barangay: string
}

/** "Purok 4, Brgy. Maputi, Naawan, Misamis Oriental" */
export function composeAddress({ purok, barangay }: AddressParts): string {
  return [purok.trim(), barangay.trim() ? `Brgy. ${barangay.trim()}` : "", NAAWAN_MUNICIPALITY, NAAWAN_PROVINCE].filter(Boolean).join(", ")
}

/** "Purok 4", "Purok-4", "P-4", "Prk. 4" → "Purok 4"; anything else → trimmed as typed */
export function normalizePurok(raw: string | null | undefined): string {
  const v = (raw ?? "").trim()
  const m = v.match(/^(?:purok|prk\.?|p)\s*[-.]?\s*([0-9]+[a-z]?|[ivx]+)\b(.*)$/i)
  return m ? `Purok ${m[1].toUpperCase()}${m[2] ? m[2] : ""}`.trim() : v
}

/** The Purok part of a saved address line, if it has one (for editing an existing record). */
export function purokOf(address: string | null | undefined): string {
  const first = (address ?? "").split(",")[0]?.trim() ?? ""
  return /^(purok|prk\.?|p\s*-?\s*\d)/i.test(first) ? normalizePurok(first) : ""
}
