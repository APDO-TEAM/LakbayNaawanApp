import type { Metadata } from "next"
import Image from "@/components/shared/safe-image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CalendarDays, ChevronDown, Clock, Info, MapPin, Ticket, Users, Wallet } from "lucide-react"
import { getSharedItinerary } from "@/lib/services/visitor-plans.service"
import { refreshSnapshot } from "@/lib/services/plan-refresh.service"
import { BackButton } from "@/components/shared/back-button"
import { formatCurrency } from "@/lib/utils/format"

export const metadata: Metadata = { title: "Shared Itinerary" }
export const dynamic = "force-dynamic"

const to12 = (t: string) => t // already "8:00 AM"
function addMinutes(t: string, min: number) {
  const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!m) return t
  let total = ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2]) + min
  total = ((total % 1440) + 1440) % 1440
  const h = Math.floor(total / 60)
  return `${h % 12 || 12}:${String(total % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`
}

/**
 * A shared itinerary's simple preview (#242 §4): days with their destinations (photo, name, visit time,
 * entrance fee per person, category), the Trip Overview and Included Destinations on the right, and one
 * Use This Itinerary button. No map, export, save or extra panels — that's the Draft Itinerary's job.
 */
export default async function SharedItineraryPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const row = key.length <= 40 ? await getSharedItinerary(key) : null
  if (!row) notFound()
  // #334: the preview shows the latest times and fees, the same as Use This Itinerary opens
  const it = { ...row, snapshot: await refreshSnapshot(row.snapshot) }
  const days = it.snapshot.itinerary.days.map((d) => ({ dayNumber: d.dayNumber, stops: d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : [])) }))
  const all = days.flatMap((d) => d.stops)
  const unique = [...new Map(all.map((s) => [s.spot.id, s.spot])).values()]
  const cover = unique.find((s) => s.coverImage)?.coverImage

  return (
    <div className="min-h-screen bg-[#f6f8f4] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <BackButton href="/itinerary/explore" label="Explore Other Itineraries" />
        <div className="relative h-40 overflow-hidden rounded-3xl bg-emerald-100 sm:h-52">
          {cover && <Image src={cover} alt="" fill priority sizes="100vw" className="object-cover" />}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-stone-900">{it.name}</h1>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">Shared by a Traveler</span>
          </div>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-semibold text-stone-800">
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-5 w-5 text-emerald-700" />{it.numberOfDays} Day{it.numberOfDays === 1 ? "" : "s"}</span>
            <span className="inline-flex items-center gap-1.5"><Users className="h-5 w-5 text-emerald-700" />{it.groupSize} Traveler{it.groupSize === 1 ? "" : "s"}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-5 w-5 text-emerald-700" />{unique.length} Destination{unique.length === 1 ? "" : "s"}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Itinerary" className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <h2 className="flex items-center gap-2 bg-emerald-50 px-5 py-3 text-lg font-bold text-stone-900"><CalendarDays className="h-5 w-5 text-emerald-700" />Itinerary</h2>
            <div className="space-y-2 p-3">
              {days.map((d) => (
                <details key={d.dayNumber} open={d.dayNumber === 1} className="group rounded-xl bg-emerald-50/50">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-bold text-stone-900 [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-emerald-700" />Day {d.dayNumber}</span>
                    <ChevronDown className="h-5 w-5 text-stone-500 transition group-open:rotate-180" />
                  </summary>
                  <ul aria-label={`Day ${d.dayNumber} destinations`} className="divide-y divide-stone-100 bg-white">
                    {d.stops.map((s) => (
                      <li key={`${s.spot.id}-${s.order}`} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
                        <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100">{s.spot.coverImage && <Image src={s.spot.coverImage} alt="" fill sizes="80px" className="object-cover" />}</div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-stone-900">{s.spot.name}</p>
                          <p className="flex items-center gap-1.5 text-sm text-stone-600"><Clock className="h-3.5 w-3.5" />{to12(s.estimatedArrivalTime)} – {addMinutes(s.estimatedArrivalTime, s.estimatedDurationMinutes)}</p>
                        </div>
                        <p className="flex items-center gap-2 text-sm"><Ticket className="h-4 w-4 text-emerald-700" /><span><span className="block text-xs text-stone-500">Entrance Fee</span><span className="font-bold text-stone-900">{s.adultFeeApplied > 0 ? `${formatCurrency(s.adultFeeApplied)} / pax` : "Free"}</span></span></p>
                        {s.spot.category && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">{s.spot.category.name}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>

          <div className="space-y-4">
            <section aria-label="Trip Overview" className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
              <h2 className="flex items-center gap-2 bg-emerald-50 px-5 py-3 font-bold text-stone-900"><Info className="h-5 w-5 text-emerald-700" />Trip Overview</h2>
              <dl className="space-y-2 p-5 text-sm">
                {[[CalendarDays, "Duration", `${it.numberOfDays} Day${it.numberOfDays === 1 ? "" : "s"}`], [Users, "Travelers", `${it.groupSize} Traveler${it.groupSize === 1 ? "" : "s"}`], [MapPin, "Destinations", `${unique.length} Tourist Spot${unique.length === 1 ? "" : "s"}`], [Wallet, "Est. Budget", formatCurrency(it.totalEstimatedCost)]].map(([Icon, l, v]) => {
                  const I = Icon as typeof CalendarDays
                  return <div key={l as string} className="flex items-center gap-3"><I className="h-4 w-4 text-emerald-700" /><dt className="w-28 text-stone-600">{l as string}:</dt><dd className="font-semibold text-stone-900">{v as string}</dd></div>
                })}
              </dl>
            </section>
            <section aria-label="Included Destinations" className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
              <h2 className="flex items-center gap-2 bg-emerald-50 px-5 py-3 font-bold text-stone-900"><MapPin className="h-5 w-5 text-emerald-700" />Included Destinations</h2>
              <ul className="grid grid-cols-3 gap-2 p-3">
                {unique.map((s) => (
                  <li key={s.id} className="text-center">
                    <div className="relative h-16 overflow-hidden rounded-lg bg-stone-100">{s.coverImage && <Image src={s.coverImage} alt="" fill sizes="120px" className="object-cover" />}</div>
                    <p className="mt-1 line-clamp-2 text-xs font-semibold text-stone-800">{s.name}</p>
                  </li>
                ))}
              </ul>
            </section>
            <div className="flex justify-center">
              <Link href={`/itinerary?use=${it.shareToken}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-8 py-3 font-bold text-white hover:bg-emerald-950">
                <CalendarDays className="h-5 w-5" />Use This Itinerary
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
