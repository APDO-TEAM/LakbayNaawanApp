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

  return (
    <div className="min-h-screen bg-[#fbf7f0] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Back to Events replaces the breadcrumb (#266), like every other details page */}
        <BackButton href="/events" label="Events" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <EventGallery images={eventImages(e)} title={e.title} />
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-700">{EVENT_CATEGORY_LABELS[e.category as EventCategory] ?? "Other"}</span>
              <ShareButton title={e.title} />
            </div>
            <h1 className="text-3xl font-bold text-stone-900 sm:text-4xl">{e.title}</h1>
            {e.status === "COMPLETED" && <p className="w-fit rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-600">This event has ended</p>}
            <dl aria-label="Event details" className="space-y-3 text-stone-800">
              <div className="flex items-center gap-3"><dt className="sr-only">Date</dt><CalendarDays className="h-5 w-5 text-emerald-700" /><dd>{eventDates(start, end)}</dd></div>
              <div className="flex items-center gap-3"><dt className="sr-only">Time</dt><Clock className="h-5 w-5 text-emerald-700" /><dd>{time(start)} – {time(end)}</dd></div>
              {where && <div className="flex items-center gap-3"><dt className="sr-only">Venue</dt><MapPin className="h-5 w-5 text-emerald-700" /><dd>{where}</dd></div>}
              <div className="flex items-center gap-3"><dt className="sr-only">Entrance fee</dt><Ticket className="h-5 w-5 text-emerald-700" /><dd>{e.entranceFee ? formatCurrency(e.entranceFee) : "Free"}</dd></div>
              {e.organizer && <div className="flex items-center gap-3"><dt className="sr-only">Organizer</dt><Users className="h-5 w-5 text-emerald-700" /><dd>Organizer: {e.organizer}</dd></div>}
            </dl>
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {e.description && (
            <section aria-label="About the Event">
              <h2 className="text-xl font-bold text-stone-900">About the Event</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-700">{e.description}</p>
            </section>
          )}
          {(where || e.lat != null) && (
            <section aria-label="Event Location" className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
              <h2 className="font-bold text-stone-900">Event Location</h2>
              {e.lat != null && e.lng != null && <LocationMapPreview lat={e.lat} lng={e.lng} label={e.venue ?? e.title} />}
              <p className="text-sm text-stone-700"><span className="font-semibold text-stone-900">{e.venue}</span>{e.address && <><br />{e.address}</>}</p>
              {mapsUrl && <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">View on Map<ExternalLink className="h-4 w-4" /></a>}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
