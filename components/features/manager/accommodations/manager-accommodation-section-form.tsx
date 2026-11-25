"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, CheckCircle2, AlertCircle, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { LocationPickerModal } from "@/components/features/itinerary/location-picker-modal"
import { updateManagerAccommodationAction } from "@/app/manager/(protected)/accommodations/actions"

export interface ManagerAccommodationValues {
  name: string
  accommodationType: string
  shortDesc: string
  description: string
  checkInTime: string
  checkOutTime: string
  amenityIds: string[]
  contactPhone: string
  contactEmail: string
  website: string
  facebookUrl: string
  googleMapsUrl: string
  address: string
  barangay: string
  lat: number | null
  lng: number | null
}

type Section = "overview" | "amenities" | "contact"

const FIELDS: Record<Section, (keyof ManagerAccommodationValues)[]> = {
  overview: ["name", "accommodationType", "shortDesc", "description", "checkInTime", "checkOutTime"],
  amenities: ["amenityIds"],
  contact: ["contactPhone", "contactEmail", "website", "facebookUrl", "googleMapsUrl", "address", "barangay", "lat", "lng"],
}

/** One tab of the manager's Accommodation Management page; saves only that tab's fields. */
export function ManagerAccommodationSectionForm({
  accommodationId,
  section,
  initial,
  amenities = [],
}: {
  accommodationId: string
  section: Section
  initial: ManagerAccommodationValues
  amenities?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [values, setValues] = useState(initial)
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const set = <K extends keyof ManagerAccommodationValues>(k: K, v: ManagerAccommodationValues[K]) => {
    setSaved(false)
    setValues((prev) => ({ ...prev, [k]: v }))
  }
  const dirty = FIELDS[section].some((k) => JSON.stringify(values[k]) !== JSON.stringify(initial[k]))

  function save() {
    setError(null)
    const payload = Object.fromEntries(FIELDS[section].map((k) => [k, values[k]]))
    startTransition(async () => {
      const r = await updateManagerAccommodationAction(accommodationId, payload)
      if (!r.success) {
        setError(r.error)
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  const text = (k: keyof ManagerAccommodationValues, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`m-${k}`}>{label}</Label>
      <Input id={`m-${k}`} value={String(values[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} {...props} />
    </div>
  )

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      {saved && !dirty && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Saved — the public page is updated.</p>
      )}
      {error && <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}

      {section === "overview" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {text("name", "Accommodation Name")}
            <div className="space-y-1.5">
              <Label htmlFor="m-accommodationType">Accommodation Type</Label>
              <select id="m-accommodationType" className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm" value={values.accommodationType} onChange={(e) => set("accommodationType", e.target.value)}>
                <option value="">Select a type…</option>
                {ACCOMMODATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          {text("shortDesc", "Short Description", { maxLength: 280 })}
          <div className="space-y-1.5">
            <Label htmlFor="m-description">Description</Label>
            <Textarea id="m-description" rows={4} value={values.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {text("checkInTime", "Check-in Time", { type: "time" })}
            {text("checkOutTime", "Check-out Time", { type: "time" })}
          </div>
        </>
      )}

      {section === "amenities" && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Amenities">
          {amenities.map((a) => {
            const on = values.amenityIds.includes(a.id)
            return (
              <button key={a.id} type="button" aria-pressed={on}
                onClick={() => set("amenityIds", on ? values.amenityIds.filter((x) => x !== a.id) : [...values.amenityIds, a.id])}
                className={cn("rounded-full border px-3 py-1 text-sm", on ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-stone-300 text-stone-600")}>
                {a.name}
              </button>
            )
          })}
        </div>
      )}

      {section === "contact" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {text("contactPhone", "Phone Number")}
            {text("contactEmail", "Email", { type: "email" })}
            {text("website", "Website", { placeholder: "https://…" })}
            {text("facebookUrl", "Facebook Page", { placeholder: "https://facebook.com/…" })}
          </div>
          {text("address", "Address")}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {text("barangay", "Barangay")}
            {text("googleMapsUrl", "Google Maps Link", { placeholder: "https://maps.google.com/…" })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" className="gap-2 rounded-xl" onClick={() => setMapOpen(true)}>
              <MapPin className="h-4 w-4" />{values.lat != null ? "Change Location on Map" : "Find Location on Map"}
            </Button>
            {values.lat != null && values.lng != null && (
              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">📍 {values.lat.toFixed(5)}, {values.lng.toFixed(5)}</span>
            )}
          </div>
          <p className="text-xs text-stone-400">Guests contact you here to ask about availability — the website doesn&apos;t take bookings.</p>
          <LocationPickerModal
            title="Pin the Exact Location"
            open={mapOpen}
            onClose={() => setMapOpen(false)}
            initialLat={values.lat ?? undefined}
            initialLng={values.lng ?? undefined}
            onConfirm={(_l, lat, lng, resolved) => {
              setValues((prev) => ({ ...prev, lat, lng, ...(resolved?.address && { address: resolved.address }), ...(resolved?.barangay && { barangay: resolved.barangay }) }))
              setSaved(false)
              setMapOpen(false)
            }}
          />
        </>
      )}

      <div className="flex justify-end">
        <Button onClick={save} disabled={!dirty || isPending} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
        </Button>
      </div>
    </div>
  )
}
