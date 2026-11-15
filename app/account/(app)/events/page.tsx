import type { Metadata } from "next"
import { CalendarDays } from "lucide-react"
import { getPublicEvents } from "@/lib/services/activities.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader, AccountPlaceCard, cardGrid } from "@/components/features/tourist/account-ui"
import { eventDates } from "@/lib/utils/event-dates"

export const metadata: Metadata = { title: "Events — Tourist Account" }

// The same published events as the public website, from Events Management (#177 §9)
export default async function AccountEventsPage() {
  const events = await getPublicEvents()
  return (
    <div>
      <AccountPageHeader icon={CalendarDays} title="Events in Naawan" description="Stay updated on upcoming events and activities." />
      {events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No upcoming events" description="New events from the Naawan Tourism Office will appear here." />
      ) : (
        <div className={cardGrid}>
          {events.map((e) => (
            <AccountPlaceCard key={e.id} href={`/account/events/${e.id}`} name={e.title} image={e.imageUrl} badge={e.activity?.name} fallbackIcon={CalendarDays}
              lines={[<span key="d" className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{eventDates(e.startAt, e.endAt)}</span>]} />
          ))}
        </div>
      )}
    </div>
  )
}
