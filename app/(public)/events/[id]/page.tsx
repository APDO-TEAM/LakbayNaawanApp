import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CalendarDays, Tag } from "lucide-react"
import { DetailCover } from "@/components/shared/detail-cover"
import { getPublicEvent } from "@/lib/services/activities.service"
import { eventDates, hasEnded } from "@/lib/utils/event-dates"

interface EventPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const event = await getPublicEvent((await params).id)
  if (!event) return { title: "Event Not Found" }
  return {
    title: event.title,
    description: event.description ?? undefined,
    openGraph: { title: `${event.title} | LakbayNaawan`, images: [{ url: event.imageUrl }], type: "article" },
  }
}

/** One event's own details (#158): its category is only a label. */
export default async function EventPage({ params }: EventPageProps) {
  const event = await getPublicEvent((await params).id)
  if (!event) notFound()
  const ended = hasEnded(event.endAt)

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      <DetailCover photos={[event.imageUrl]} name={event.title} back={{ href: "/events", label: "Events" }} title={event.title} />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <article aria-label="Event details" className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-sm">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500"><CalendarDays className="h-4 w-4" />When</dt>
              <dd className="mt-1 font-semibold text-stone-900">{eventDates(event.startAt, event.endAt)}</dd>
              {ended && <dd className="mt-1 inline-block rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">This event has ended</dd>}
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500"><Tag className="h-4 w-4" />Category</dt>
              <dd className="mt-1"><span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">{event.activity.name}</span></dd>
            </div>
          </dl>
          {event.description && (
            <div className="mt-6 border-t border-stone-100 pt-6">
              <h2 className="text-lg font-bold text-stone-900">About this event</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-700">{event.description}</p>
            </div>
          )}
        </article>
      </div>
    </div>
  )
}
