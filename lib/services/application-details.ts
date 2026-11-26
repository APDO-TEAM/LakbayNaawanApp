import { APPLICATION_DINING_MEAL_LABELS } from "@/lib/validations/establishment-application.schema"

/**
 * #358: the registration form's type-specific details (fees, hours, amenities, links, tags, prices…) are
 * kept with the application as a labeled section at the end of its description (composeDescription in
 * establishment-applications.service.ts). On approval this reads them back so each one lands in its own
 * field of the new Tourist Spot, Dining or Accommodation — nothing to re-enter — and the description
 * becomes the applicant's own text again.
 */
export const DETAILS_MARKER = "— Additional details provided by the applicant —"

const LABELS = [
  "Suggested category", "Amenities", "Activities", "Entrance fees", "Operating hours", "Contact email", "Website",
  "Facebook", "Google Maps", "Safety notes", "Travel tips", "Rules & regulations", "Recommended for",
  "Food-type / dietary tags", "Price range (per person)", "Average wait time", "Specialties / popular dishes", "Notes",
] as const
type Label = (typeof LABELS)[number]

export interface ApplicationDetails {
  description: string
  categoryName?: string
  amenityNames: string[]
  activityNames: string[]
  tagNames: string[]
  adultFee?: number
  childFee?: number
  seniorFee?: number
  openingTime?: string
  closingTime?: string
  contactEmail?: string
  website?: string
  facebookUrl?: string
  googleMapsUrl?: string
  safetyNotes?: string
  travelTips?: string
  rulesAndRegulations?: string
  recommendedMeals: ("BREAKFAST" | "LUNCH" | "DINNER")[]
  priceMin?: number
  priceMax?: number
  avgWaitMinutes?: number
  specialties?: string
  notes?: string
}

const list = (v?: string) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : [])
const num = (v?: string) => {
  const n = v == null ? NaN : Number(v.replace(/[₱,\s]/g, ""))
  return Number.isFinite(n) ? n : undefined
}
const time = (v?: string) => (v && v !== "—" ? v : undefined)

export function parseApplicationDetails(raw: string): ApplicationDetails {
  const at = raw.lastIndexOf(`\n\n${DETAILS_MARKER}\n`)
  const out: ApplicationDetails = { description: raw, amenityNames: [], activityNames: [], tagNames: [], recommendedMeals: [] }
  if (at < 0) return out
  out.description = raw.slice(0, at).trimEnd()
  // "Label: value" lines; a line that starts with no known label continues the previous value
  const fields = new Map<Label, string>()
  let current: Label | null = null
  for (const line of raw.slice(at + DETAILS_MARKER.length + 3).split("\n")) {
    const label = LABELS.find((l) => line.startsWith(`${l}: `))
    if (label) { current = label; fields.set(label, line.slice(label.length + 2)) }
    else if (current) fields.set(current, `${fields.get(current)}\n${line}`)
  }
  const f = (l: Label) => fields.get(l)?.trim() || undefined

  out.categoryName = f("Suggested category")
  out.amenityNames = list(f("Amenities"))
  out.activityNames = list(f("Activities"))
  out.tagNames = list(f("Food-type / dietary tags"))
  for (const part of list(f("Entrance fees"))) {
    const m = part.match(/^(Adult|Child|Senior\/PWD) ₱(.+)$/)
    if (m) out[m[1] === "Adult" ? "adultFee" : m[1] === "Child" ? "childFee" : "seniorFee"] = num(m[2])
  }
  const hours = f("Operating hours")?.match(/^(.+) to (.+)$/)
  if (hours) { out.openingTime = time(hours[1]); out.closingTime = time(hours[2]) }
  out.contactEmail = f("Contact email")
  out.website = f("Website")
  out.facebookUrl = f("Facebook")
  out.googleMapsUrl = f("Google Maps")
  out.safetyNotes = f("Safety notes")
  out.travelTips = f("Travel tips")
  out.rulesAndRegulations = f("Rules & regulations")
  const byLabel = Object.fromEntries(Object.entries(APPLICATION_DINING_MEAL_LABELS).map(([k, v]) => [v, k]))
  out.recommendedMeals = list(f("Recommended for")).flatMap((m) => (byLabel[m] ? [byLabel[m] as "BREAKFAST" | "LUNCH" | "DINNER"] : []))
  const price = f("Price range (per person)")?.match(/^₱(.+) – ₱(.+)$/)
  if (price) { out.priceMin = num(price[1]); out.priceMax = num(price[2]) }
  out.avgWaitMinutes = num(f("Average wait time")?.replace(/ minutes$/, ""))
  out.specialties = f("Specialties / popular dishes")
  out.notes = f("Notes")
  return out
}
