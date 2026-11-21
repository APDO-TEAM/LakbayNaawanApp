import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { CalendarDays, MapPin, Search, Ticket } from "lucide-react"
import { getPublicEvents } from "@/lib/services/events.service"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { EmptyState } from "@/components/shared/empty-state"
import { TOWN_HALL_COVER, TOWN_HALL_COVER_POSITION } from "@/lib/utils/town-hall-cover"
import { eventDates } from "@/lib/utils/event-dates"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABELS, type EventCategory } from "@/lib/validations/event.schema"

export const metadata: Metadata = {
  title: "Events",
  description: "Festivals, celebrations and other events in Naawan, Misamis Oriental.",
}
export const dynamic = "force-dynamic"

type Params = { category?: string; q?: string; on?: string }

/**
 * Public Events (#159): the Tourism Office's published events — upcoming and ongoing, soonest first —
 * with category filters, search and a date. Each card opens the event's own details.
 */
export default async function EventsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams
  const category = EVENT_CATEGORIES.find((c) => c === p.category) as EventCategory | undefined
  const events = await getPublicEvents({ category, q: p.q?.slice(0, 80), on: p.on })
  const href = (over: Partial<Params>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...p, ...over })) if (v) q.set(k, v)
    return q.size ? `/events?${q}` : "/events"
  }
  const chip = "shrink-0 rounded-full px-4 py-2 text-sm font-semibold shadow-sm"

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      <PageHero image={TOWN_HALL_COVER} imagePosition={TOWN_HALL_COVER_POSITION} eyebrow="Celebrations · Culture · Community" title="Events" scriptTitle="in Naawan">
        <form action="/events" aria-label="Find events" className="flex flex-col gap-2 sm:flex-row">
          {category && <input type="hidden" name="category" value={category} />}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Search events" placeholder="Search events, festivals, or activities…" className="h-12 w-full rounded-full border-0 bg-white pl-11 pr-4 text-sm text-stone-900 shadow-lg" />
          </div>
          <input type="date" name="on" defaultValue={p.on ?? ""} aria-label="Event date" className="h-12 rounded-full border-0 bg-white px-4 text-sm text-stone-900 shadow-lg" />
          <button type="submit" className="h-12 rounded-full bg-emerald-700 px-6 text-sm font-semibold text-white shadow-lg hover:bg-emerald-800">Search</button>
        </form>
      </PageHero>
      <div className="mx-auto max-w-7xl space-y-5 px-4 pb-12 pt-4 sm:px-6 lg:px-8">
        <nav aria-label="Event categories" className="flex gap-2 overflow-x-auto pb-1">
          <Link href={href({ category: undefined })} aria-current={!category ? "true" : undefined} className={cn(chip, !category ? "bg-emerald-700 text-white" : "bg-white text-stone-800")}>All</Link>
          {EVENT_CATEGORIES.map((c) => (
            <Link key={c} href={href({ category: c })} aria-current={category === c ? "true" : undefined} className={cn(chip, category === c ? "bg-emerald-700 text-white" : "bg-white text-stone-800")}>{EVENT_CATEGORY_LABELS[c]}</Link>
          ))}
        </nav>
        {events.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No events found" description={p.q || p.on || category ? "Try another search, date or category." : "Festivals and celebrations appear here when the Tourism Office posts them."} />
        ) : (
          <>
            <ResultsBar count={`${events.length} event${events.length !== 1 ? "s" : ""} in Naawan`} />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((e) => (
                <Link key={e.id} href={`/events/${e.id}`} aria-label={e.title}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                    <Image src={e.imageUrl} alt={e.title} fill className="object-cover transition-transform duration-300 group-hover:scale-105" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                    <span className="absolute left-3 top-3 rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white shadow-sm">{EVENT_CATEGORY_LABELS[e.category as EventCategory] ?? "Other"}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-5">
                    {/* One title style for every card (#266): same font, size and weight, two lines at most */}
                    <h2 className="line-clamp-2 min-h-[3.5rem] font-sans text-lg font-bold normal-case leading-7 tracking-normal text-stone-900 group-hover:text-emerald-700">{e.title.normalize("NFKC")}</h2>
                    <p className="flex items-center gap-1.5 text-sm text-stone-700"><CalendarDays className="h-4 w-4 shrink-0 text-emerald-700" />{eventDates(e.eventStartAt ?? e.startAt, e.eventEndAt ?? e.endAt)}</p>
                    {e.venue && <p className="flex items-center gap-1.5 text-sm text-stone-700"><MapPin className="h-4 w-4 shrink-0 text-emerald-700" />{e.venue}</p>}
                    <p className="flex items-center gap-1.5 text-sm text-stone-700"><Ticket className="h-4 w-4 shrink-0 text-emerald-700" />{e.entranceFee ? formatCurrency(e.entranceFee) : "Free"}</p>
                    {e.description && <p className="line-clamp-2 text-sm text-stone-600">{e.description}</p>}
                    <span className={cn("mt-auto w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", e.status === "ONGOING" ? "bg-sky-50 text-sky-700" : "bg-emerald-50 text-emerald-700")}>{e.status === "ONGOING" ? "Happening now" : "Upcoming"}</span>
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
