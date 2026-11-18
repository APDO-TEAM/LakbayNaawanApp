import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Building2, CalendarDays, Heart, History, Map, PlusCircle } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getPlanCounts } from "@/lib/services/tourist-plans.service"
import { getLatestEstablishmentUpdates } from "@/lib/services/tourist-dashboard.service"
import { getPublicEvents } from "@/lib/services/activities.service"
import { eventDates } from "@/lib/utils/event-dates"

export const metadata: Metadata = { title: "Dashboard — Tourist Account" }

// Tourist Dashboard (#177 §3): shortcuts to the tourist's own travel, latest updates and upcoming events
export default async function TouristDashboardPage() {
  const session = await requireTourist()
  const [counts, updates, events] = await Promise.all([getPlanCounts(session.user.id), getLatestEstablishmentUpdates(4), getPublicEvents()])
  const shortcuts = [
    { href: "/account/plans", icon: Map, title: "My Plans", desc: `${counts.plans} plan${counts.plans !== 1 ? "s" : ""} · ${counts.drafts} draft${counts.drafts !== 1 ? "s" : ""}` },
    { href: "/account/new-itinerary", icon: PlusCircle, title: "New Itinerary", desc: "Create another travel plan" },
    { href: "/account/history", icon: History, title: "Travel History", desc: `${counts.completed} completed trip${counts.completed !== 1 ? "s" : ""}` },
    { href: "/account/saved", icon: Heart, title: "Saved Places", desc: `${counts.places} saved destination${counts.places !== 1 ? "s" : ""}` },
  ]
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-emerald-900 px-6 py-8 text-white sm:px-10 sm:py-10">
        <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" className="object-cover opacity-50" />
        <div className="relative">
          <h1 className="text-2xl font-bold sm:text-3xl">Welcome back, Traveler!</h1>
          <p className="mt-1 max-w-md text-sm text-white/90 sm:text-base">Plan, explore, and experience the best of Naawan.</p>
        </div>
      </section>

      <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shortcuts.map((s) => (
          <Link key={s.href} href={s.href} className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><s.icon className="h-5 w-5" /></span>
            <span className="mt-2 font-bold text-stone-900">{s.title}</span>
            <span className="text-xs text-stone-500">{s.desc}</span>
          </Link>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <section aria-label="Latest Establishment Updates" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-stone-900"><Building2 className="h-5 w-5 text-emerald-700" />Latest Establishment Updates</h2>
          {updates.length === 0 ? <p className="text-sm text-stone-500">No recent updates.</p> : (
            <ul className="space-y-3">
              {updates.map((u) => (
                <li key={`${u.kind}-${u.slug}`}>
                  <Link href={u.href} className="flex items-center gap-3 rounded-xl p-1 hover:bg-stone-50">
                    <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">{u.image && <Image src={u.image} alt="" fill sizes="64px" className="object-cover" />}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-stone-900">{u.name}</span>
                      <span className="block text-xs text-stone-500">{u.kind} · updated {u.updatedAt.toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-label="Upcoming Events in Naawan" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-stone-900"><CalendarDays className="h-5 w-5 text-emerald-700" />Upcoming Events in Naawan</h2>
            <Link href="/account/events" className="flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">View Events<ArrowRight className="h-4 w-4" /></Link>
          </div>
          {events.length === 0 ? <p className="text-sm text-stone-500">No upcoming events right now.</p> : (
            <ul className="space-y-3">
              {events.slice(0, 3).map((e) => (
                <li key={e.id}>
                  <Link href={`/account/events/${e.id}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-stone-50">
                    <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">{e.imageUrl && <Image src={e.imageUrl} alt="" fill sizes="64px" className="object-cover" />}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-stone-900">{e.title}</span>
                      <span className="block text-xs text-stone-500">{eventDates(e.startAt, e.endAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
