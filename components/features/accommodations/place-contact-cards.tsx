import type { ReactNode } from "react"
import { Phone, Mail, Globe, Share2, MapPin, ExternalLink, Info, type LucideIcon } from "lucide-react"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"

function SideCard({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-5 space-y-3">
      <h2 className="flex items-center gap-2.5 font-semibold text-stone-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Icon className="h-4 w-4" /></span>
        {title}
      </h2>
      {children}
    </section>
  )
}

export interface PlaceContact {
  contactPhone?: string | null
  contactEmail?: string | null
  website?: string | null
  facebookUrl?: string | null
}

/** "Contact Information" — phone, email, website, Facebook (Revision Report v2 §6.4/6.5). */
export function ContactCard({ place }: { place: PlaceContact }) {
  const rows = [
    place.contactPhone && { icon: Phone, label: place.contactPhone, href: `tel:${place.contactPhone}` },
    place.contactEmail && { icon: Mail, label: place.contactEmail, href: `mailto:${place.contactEmail}` },
    place.website && { icon: Globe, label: place.website.replace(/^https?:\/\//, ""), href: place.website, external: true },
    place.facebookUrl && { icon: Share2, label: place.facebookUrl.replace(/^https?:\/\/(www\.)?/, ""), href: place.facebookUrl, external: true },
  ].filter(Boolean) as { icon: LucideIcon; label: string; href: string; external?: boolean }[]
  return (
    <SideCard icon={Phone} title="Contact Information">
      {rows.length === 0 ? (
        <p className="text-sm text-stone-400">No contact details yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map(({ icon: Icon, label, href, external }) => (
            <li key={href}>
              <a href={href} {...(external && { target: "_blank", rel: "noopener noreferrer" })}
                className="flex items-center gap-3 text-sm text-stone-700 hover:text-emerald-700">
                <Icon className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className={`truncate ${external ? "text-sky-700" : ""}`}>{label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </SideCard>
  )
}

/** "Location" — small map plus View on Google Maps. */
export function LocationCard({ name, lat, lng, mapsUrl }: { name: string; lat: number | null; lng: number | null; mapsUrl: string | null }) {
  if (lat == null || lng == null) {
    if (!mapsUrl) return null
  }
  return (
    <SideCard icon={MapPin} title="Location">
      {lat != null && lng != null && <LocationMapPreview lat={lat} lng={lng} label={name} />}
      {mapsUrl && (
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold text-stone-700 hover:border-emerald-300 hover:text-emerald-700">
          <MapPin className="h-4 w-4" />View on Google Maps<ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </SideCard>
  )
}

/** Labelled rows ("Type", "Check-in Time"…) in a side card. */
export function InfoCard({ icon, title, rows }: { icon: LucideIcon; title: string; rows: { label: string; value: ReactNode; icon?: LucideIcon }[] }) {
  return (
    <SideCard icon={icon} title={title}>
      <dl className="divide-y divide-stone-100 text-sm">
        {rows.map(({ label, value, icon: RowIcon }) => (
          <div key={label} className="grid grid-cols-[1fr_1.2fr] gap-3 py-2">
            <dt className="flex items-center gap-2 text-stone-500">{RowIcon && <RowIcon className="h-4 w-4 text-stone-400" />}{label}</dt>
            <dd className="text-stone-800">{value}</dd>
          </div>
        ))}
      </dl>
    </SideCard>
  )
}

export function ReservationNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
      <Info className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />{children}
    </p>
  )
}

export function mapsUrlFor(place: { googleMapsUrl?: string | null; lat: number | null; lng: number | null }) {
  return place.googleMapsUrl || (place.lat != null && place.lng != null ? `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}` : null)
}
