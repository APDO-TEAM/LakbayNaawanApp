import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, MapPinned, Search, Users } from "lucide-react"
import { getSharedItineraries, type SharedSort } from "@/lib/services/visitor-plans.service"
import { BackButton } from "@/components/shared/back-button"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Explore Other Itineraries",
  description: "Discover travel plans created and shared by other visitors to Naawan. Use one for your own trip.",
}
export const dynamic = "force-dynamic"

type Params = { q?: string; sort?: string; days?: string; travelers?: string; page?: string }

const SORTS: [SharedSort, string][] = [["recent", "Most Recent"], ["shortest", "Shortest Trip"], ["longest", "Longest Trip"], ["travelers", "Most Travelers"]]
const DAYS = [["", "All Days"], ["1", "1 Day"], ["2", "2 Days"], ["3", "3 Days"], ["4", "4+ Days"]] as const
const TRAVELERS = [["", "All"], ["1", "1 Traveler"], ["2", "2 Travelers"], ["3-5", "3–5 Travelers"], ["6", "6+ Travelers"]] as const
const select = "h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-800"

/**
 * Explore Other Itineraries (#242): itineraries visitors made or changed, saved, and chose to share.
 * Search, sort and two filters; each card opens a preview or goes straight to Use This Itinerary.
 */
export default async function ExploreItinerariesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams
  const sort = (SORTS.find(([k]) => k === p.sort)?.[0] ?? "recent") as SharedSort
  const days = Number(p.days) || undefined
  const travelers = TRAVELERS.some(([k]) => k && k === p.travelers) ? (p.travelers as "1" | "2" | "3-5" | "6") : undefined
  const { items, total, page, pages } = await getSharedItineraries({ search: p.q?.slice(0, 80), sort, days, travelers, page: Number(p.page) || 1 })
  const href = (over: Partial<Params>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...p, ...over })) if (v) q.set(k, String(v))
    return q.size ? `/itinerary/explore?${q}` : "/itinerary/explore"
  }

  return (
    <div className="min-h-screen bg-[#f6f8f4] pb-12">
      <section className="relative overflow-hidden">
        <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/30 to-black/10" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-8 text-white sm:px-6 lg:px-8">
          <BackButton href="/itinerary" label="Itinerary" className="mb-5 border-white/70 bg-white/90 text-stone-900" />
          <div className="flex items-start gap-4">
            <MapPinned aria-hidden className="hidden h-14 w-14 shrink-0 sm:block" strokeWidth={1.5} />
            <div>
              <h1 className="text-3xl font-bold sm:text-4xl">Explore Other Itineraries</h1>
              <p className="mt-1 max-w-2xl text-white/90">Discover travel plans created and shared by other visitors. Use one for your own trip.</p>
            </div>
          </div>
        </div>
      </section>

      <div className="relative mx-auto -mt-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
          <form action="/itinerary/explore" aria-label="Find itineraries" className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input name="q" defaultValue={p.q ?? ""} aria-label="Search itineraries" placeholder="Search itineraries (e.g., waterfalls, resort, nature trip)…" className="h-10 w-full rounded-xl border border-stone-200 pl-9 pr-3 text-sm" />
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex">
              <select name="sort" defaultValue={sort} aria-label="Sort" className={select}>{SORTS.map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}</select>
              <select name="days" defaultValue={p.days ?? ""} aria-label="Trip Duration" className={select}>{DAYS.map(([k, l]) => <option key={k} value={k}>Trip Duration: {l}</option>)}</select>
              <select name="travelers" defaultValue={travelers ?? ""} aria-label="Travelers" className={select}>{TRAVELERS.map(([k, l]) => <option key={k} value={k}>Travelers: {l}</option>)}</select>
            </div>
            <button type="submit" className="h-10 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800">Apply</button>
          </form>

          <p className="mt-4 text-sm text-stone-500">{total} shared itinerar{total === 1 ? "y" : "ies"}</p>
          {items.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-semibold text-stone-800">No shared itineraries found</p>
              <p className="text-sm text-stone-500">{p.q || days || travelers ? "Try another search or filter." : "When visitors save and share their itineraries, they appear here."}</p>
            </div>
          ) : (
            <ul aria-label="Shared itineraries" className="mt-3 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((it) => {
                const cover = it.stops.find((s) => s.spot.coverImage)?.spot.coverImage
                const places = [...new Set(it.stops.map((s) => s.spot.name))]
                return (
                  <li key={it.shareToken} aria-label={it.name} className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                    <div className="relative h-36 bg-emerald-50">
                      {cover && <Image src={cover} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover" />}
                      <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-emerald-800 shadow">{it.label}</span>
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <h2 className="text-lg font-bold text-stone-900">{it.name}</h2>
                      <p className="flex gap-4 text-sm text-stone-600">
                        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-emerald-700" />{it.numberOfDays} Day{it.numberOfDays === 1 ? "" : "s"}</span>
                        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-emerald-700" />{it.groupSize} Traveler{it.groupSize === 1 ? "" : "s"}</span>
                      </p>
                      <p className="flex items-start gap-1.5 text-sm text-stone-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /><span className="line-clamp-2">{places.join(", ")}</span></p>
                      <div className="mt-auto flex justify-end gap-2 pt-2">
                        <Link href={`/itinerary/explore/${it.shareToken}`} className="rounded-xl border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">View Itinerary</Link>
                        <Link href={`/itinerary?use=${it.shareToken}`} className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900">Use This Itinerary</Link>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-2">
              <Link aria-label="Previous page" aria-disabled={page <= 1} href={href({ page: String(Math.max(1, page - 1)) })} className={cn("rounded-lg border border-stone-200 p-2", page <= 1 && "pointer-events-none opacity-40")}><ChevronLeft className="h-4 w-4" /></Link>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={href({ page: String(n) })} aria-current={n === page ? "page" : undefined}
                  className={cn("h-9 min-w-9 rounded-lg border px-3 py-1.5 text-center text-sm font-semibold", n === page ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 text-stone-700")}>{n}</Link>
              ))}
              <Link aria-label="Next page" aria-disabled={page >= pages} href={href({ page: String(Math.min(pages, page + 1)) })} className={cn("rounded-lg border border-stone-200 p-2", page >= pages && "pointer-events-none opacity-40")}><ChevronRight className="h-4 w-4" /></Link>
            </nav>
          )}
        </div>
      </div>
    </div>
  )
}
