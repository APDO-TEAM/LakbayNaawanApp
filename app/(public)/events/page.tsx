import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { CalendarDays } from "lucide-react"
import { getPublicEvents } from "@/lib/services/activities.service"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { EmptyState } from "@/components/shared/empty-state"
import { TOWN_HALL_COVER, TOWN_HALL_COVER_POSITION } from "@/lib/utils/town-hall-cover"
import { eventDates } from "@/lib/utils/event-dates"

export const metadata: Metadata = {
  title: "Events",
  description: "Festivals, celebrations and other events in Naawan, Misamis Oriental.",
}

export const dynamic = "force-dynamic"

// Events have their own page: a card opens the event, never its category's page (#158)
export default async function EventsPage() {
  const events = await getPublicEvents()
  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      <PageHero image={TOWN_HALL_COVER} imagePosition={TOWN_HALL_COVER_POSITION} eyebrow="Celebrate · Gather · Enjoy" title="Events" scriptTitle="in Naawan" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-12 space-y-5">
        {events.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No upcoming events" description="Festivals and celebrations appear here when the Tourism Office posts them." />
        ) : (
          <>
            <ResultsBar count={`${events.length} upcoming event${events.length !== 1 ? "s" : ""} in Naawan`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((e) => (
                <Link key={e.id} href={`/events/${e.id}`} aria-label={e.title}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                    <Image src={e.imageUrl} alt={e.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm">{e.activity.name}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-lg font-bold leading-snug text-stone-900 group-hover:text-emerald-700">{e.title}</h2>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                      <CalendarDays className="h-4 w-4 shrink-0" />{eventDates(e.startAt, e.endAt)}
                    </p>
                    {e.description && <p className="mt-2 text-sm text-stone-600 line-clamp-2">{e.description}</p>}
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
