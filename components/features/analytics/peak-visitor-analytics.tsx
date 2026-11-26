import Link from "next/link"
import { CalendarDays } from "lucide-react"
import { getPeakVisitorAnalytics, peakRange } from "@/lib/services/peak-visitors.service"
import { formatNumber } from "@/lib/utils/format"
import { PeakBarChart } from "./peak-bar-chart"
import { PeakFilters } from "./peak-filters"

export type PeakParams = { peak?: string; peakFrom?: string; peakTo?: string; peakSpot?: string }

/**
 * Peak Visitor Analytics (#167) for the Admin and Manager dashboards: filters, three summary
 * cards, then daily and monthly bar charts — all from visitor check-in records.
 * `spots` are the tourist spots the viewer may see; `all` (Admin) also allows every tourist spot.
 */
export async function PeakVisitorAnalytics({ params, spots, all, compact = false, detailsHref }: {
  params: PeakParams
  spots: { id: string; name: string }[]
  all: boolean
  /** Dashboard summary (#245): filters and the three busiest cards only; the charts live in Reports */
  compact?: boolean
  detailsHref?: string
}) {
  const range = peakRange({ range: params.peak, from: params.peakFrom, to: params.peakTo })
  // Only a spot the viewer is allowed to see can be selected; anything else means "all of theirs"
  const selected = spots.find((s) => s.id === params.peakSpot)
  const data = await getPeakVisitorAnalytics(range, selected ? [selected.id] : all ? undefined : spots.map((s) => s.id))
  const scope = selected?.name ?? (all ? "All Tourist Spots" : spots.length === 1 ? spots[0].name : "All your tourist spots")
  const cards = [
    { title: "Busiest Weekday", v: data.busiestWeekday },
    { title: "Busiest Date", v: data.busiestDate },
    { title: "Busiest Month", v: data.busiestMonth },
  ]

  return (
    <section aria-label="Peak Visitor Analytics" className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="text-base font-bold text-stone-900">Peak Visitor Analytics</h2>
        <p className="text-xs text-stone-500">When tourist spots receive the most visitors, from visitor check-in records · {scope} · {range.label}</p>
      </div>
      <PeakFilters range={range.invalid ? "custom" : range.key}
        from={range.invalid ? params.peakFrom ?? "" : range.key === "custom" ? range.fromDay : ""}
        to={range.invalid ? params.peakTo ?? "" : range.key === "custom" ? range.toDay : ""}
        spotId={selected?.id ?? ""} spots={all || spots.length > 1 ? spots : undefined} allSpotsLabel={all ? "All Tourist Spots" : "All your tourist spots"} />

      {range.invalid ? (
        <div role="alert" className="mt-5 flex items-center justify-center rounded-xl border border-red-200 bg-red-50 py-8 text-sm font-semibold text-red-700">
          Please select a valid date range — the To date can&apos;t be earlier than the From date, and dates can&apos;t be in the future.
        </div>
      ) : data.totalVisitors === 0 ? (
        <div role="status" className="mt-5 flex flex-col items-center justify-center rounded-xl bg-stone-50 py-12 text-stone-500">
          <CalendarDays className="mb-2 h-8 w-8 opacity-40" />
          <p className="font-semibold">No Visitor Data Available</p>
          <p className="text-xs">There are no visitor check-ins for {scope} in this period.</p>
        </div>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {cards.map((c) => (
              <div key={c.title} role="group" aria-label={c.title} className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-800">{c.title}</dt>
                <dd className="mt-1 text-xl font-bold text-stone-900">{c.v?.label ?? "—"}</dd>
                <dd className="text-sm text-stone-600">{c.v ? `${formatNumber(c.v.visitors)} visitor${c.v.visitors === 1 ? "" : "s"}` : ""}</dd>
              </div>
            ))}
          </dl>
          {compact ? (
            <p className="mt-3 text-xs text-stone-500">
              {formatNumber(data.totalVisitors)} visitors in this period.
              {detailsHref && <> <Link href={detailsHref} className="font-semibold text-emerald-700 hover:underline">Daily and monthly charts in Reports</Link></>}
            </p>
          ) : (<>
          <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-bold text-stone-900">Daily Visitor Trends</h3>
              <PeakBarChart data={data.daily} name="Daily Visitor Trends" />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold text-stone-900">Monthly Visitor Trends</h3>
              <PeakBarChart data={data.monthly} name="Monthly Visitor Trends" />
            </div>
          </div>
          <p className="mt-3 text-xs text-stone-500">{formatNumber(data.totalVisitors)} visitors in this period. The darker bar is the peak.</p>
          </>)}
        </>
      )}
    </section>
  )
}
