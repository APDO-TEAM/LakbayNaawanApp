import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarDays, Clock, ExternalLink, MapPin, Ticket, Users } from "lucide-react"
import { eventImages, getPublicEvent } from "@/lib/services/events.service"
import { BackButton } from "@/components/shared/back-button"
import { EventGallery } from "@/components/features/events/event-gallery"
import { eventDates } from "@/lib/utils/event-dates"
import { formatCurrency } from "@/lib/utils/format"
import { ShareButton } from "@/components/shared/share-button"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"
import { EVENT_CATEGORY_LABELS, type EventCategory } from "@/lib/validations/event.schema"

interface EventPageProps { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const event = await getPublicEvent((await params).id)
  if (!event) return { title: "Event Not Found" }
  return { title: event.title, description: event.description ?? undefined, openGraph: { title: `${event.title} | LakbayNaawan`, images: [{ url: event.imageUrl }], type: "article" } }
}

const time = (d: Date) => d.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })

/** One event's details (#159, #266): image gallery with full-screen viewing, category, schedule, venue, fee, organizer, and its place on the map. */
export default async function EventPage({ params }: EventPageProps) {
  const e = await getPublicEvent((await params).id)
  if (!e) notFound()
  const start = e.eventStartAt ?? e.startAt, end = e.eventEndAt ?? e.endAt
  const where = [e.venue, e.address].filter(Boolean).join(", ")
  const mapsUrl = e.lat != null && e.lng != null ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lng}` : where ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${where}, Naawan, Misamis Oriental`)}` : null

  const info: { icon: typeof CalendarDays; label: string; value: string }[] = [
    { icon: CalendarDays, label: "Date", value: eventDates(start, end) },
    { icon: Clock, label: "Time", value: `${time(start)} – ${time(end)}` },
    ...(e.venue ? [{ icon: MapPin, label: "Venue", value: e.venue }] : []),
    { icon: Ticket, label: "Entrance Fee", value: e.entranceFee ? formatCurrency(e.entranceFee) : "Free" },
    ...(e.organizer ? [{ icon: Users, label: "Organizer", value: e.organizer }] : []),
  ]

  // #381: two balanced columns — images and About the Event on the left; the event's information and location on the right
  return (
    <div className="min-h-screen bg-[#F5F6F5] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Back to Events replaces the breadcrumb (#266), like every other details page */}
        <BackButton href="/events" label="Events" />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <EventGallery images={eventImages(e)} title={e.title} />
            {e.description && (
              <section aria-label="About the Event" className="rounded-2xl border border-stone-200 bg-white p-5">
                <h2 className="text-lg font-bold text-[#202520]">About the Event</h2>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-700">{e.description}</p>
              </section>
            )}
          </div>
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-full bg-[#E8F5EE] px-3 py-1 text-sm font-semibold text-[#115C35]">{EVENT_CATEGORY_LABELS[e.category as EventCategory] ?? "Other"}</span>
                <ShareButton title={e.title} className="inline-flex items-center gap-2 rounded-xl border-2 border-[#115C35] bg-white px-4 py-2 text-sm font-semibold text-[#115C35] hover:bg-[#E8F5EE]" />
              </div>
              <h1 className="text-3xl font-bold text-[#202520] sm:text-4xl">{e.title}</h1>
              {e.status === "COMPLETED" && <p className="w-fit rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-600">This event has ended</p>}
            </div>
            <section aria-label="Event Information" className="rounded-2xl border border-stone-200 bg-white p-5">
              <h2 className="mb-3 text-lg font-bold text-[#202520]">Event Information</h2>
              <dl aria-label="Event details" className="divide-y divide-stone-100">
                {info.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="grid grid-cols-[1.25rem_7.5rem_minmax(0,1fr)] items-start gap-x-3 py-2.5">
                    <Icon aria-hidden className="mt-0.5 h-5 w-5 text-[#115C35]" />
                    <dt className="text-sm font-medium text-stone-500">{label}</dt>
                    <dd className="text-sm font-semibold text-[#202520]">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            {(where || e.lat != null) && (
              <section aria-label="Event Location" className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
                <h2 className="text-lg font-bold text-[#202520]">Event Location</h2>
                {e.lat != null && e.lng != null && <LocationMapPreview lat={e.lat} lng={e.lng} label={e.venue ?? e.title} />}
                <p className="text-sm text-stone-700"><span className="font-semibold text-[#202520]">{e.venue}</span>{e.address && <><br />{e.address}</>}</p>
                {mapsUrl && <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#115C35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0d4a2a]">View on Map<ExternalLink className="h-4 w-4" /></a>}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
