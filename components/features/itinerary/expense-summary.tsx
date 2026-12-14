import { Bus, CalendarDays, Home, Layers, Sparkles, Ticket, BedDouble, BarChart3 } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"

/** A cottage the visitor picked for a stop (it isn't part of the saved timeline) */
export interface CottagePick { spotName: string; label: string; ratePerDay: number }

type Status = "Confirmed" | "Estimated" | "Optional"
interface Item { label: string; detail?: string; amount: number | null; note?: string }
interface Category { key: string; label: string; icon: typeof Ticket; status: Status; items: Item[]; subtotal: number; empty?: string }

const peso = (n: number) => formatCurrency(n)

/**
 * The itemized trip cost (#375, #376), one model for the Full Expense Summary and the PNG/PDF: each day's
 * Entrance Fees, Transportation, Activities and Accommodation, then the trip's Cottage Rental and Other
 * Expenses, in that order, with subtotals, totals by category and the estimated grand total. Suggested
 * meals are listed apart and never counted.
 */
export function buildExpenseSummary(itinerary: GeneratedItinerary, cottages: CottagePick[], grandTotal: number) {
  const own = itinerary.hasOwnVehicle
  const travelers = itinerary.adultCount + itinerary.childCount + itinerary.seniorCount
  const people = (s: { adultFeeApplied: number; childFeeApplied: number; seniorFeeApplied: number }) => [
    itinerary.adultCount > 0 ? `${itinerary.adultCount} Adult${itinerary.adultCount !== 1 ? "s" : ""} × ${peso(s.adultFeeApplied)}` : null,
    itinerary.childCount > 0 ? `${itinerary.childCount} Child${itinerary.childCount !== 1 ? "ren" : ""} × ${peso(s.childFeeApplied)}` : null,
    itinerary.seniorCount > 0 ? `${itinerary.seniorCount} Senior/PWD × ${peso(s.seniorFeeApplied)}` : null,
  ].filter(Boolean).join(" + ")

  const days = itinerary.days.map((d) => {
    const entrance: Item[] = [], transport: Item[] = [], activities: Item[] = [], stays: Item[] = []
    let meals = 0
    for (const e of d.timeline) {
      if (e.type === "STOP") {
        const s = e.stop
        entrance.push({ label: s.spot.name, detail: s.entranceCost > 0 ? people(s) : undefined, amount: s.entranceCost, note: s.entranceCost === 0 ? "Free" : undefined })
        if (!own && s.transportFromLabel) {
          const unregistered = s.fareRegistered === false || (s.fareRegistered == null && s.transportCostFromPrevious === 0)
          transport.push({ label: `${s.transportFromLabel} → ${s.spot.name}`, amount: unregistered ? null : s.transportCostFromPrevious, note: unregistered ? "Fare not registered" : undefined })
        }
        for (const a of s.availableActivities.filter((x) => s.selectedActivityIds.includes(x.id)))
          activities.push({ label: a.name, detail: `${s.spot.name}${a.price ? ` · ${travelers} × ${peso(a.price)}` : ""}`, amount: (a.price ?? 0) * travelers, note: a.price ? undefined : "Free" })
      } else if (e.type === "ACCOMMODATION_CHECKIN") {
        stays.push({ label: e.accommodation.name, detail: `${e.accommodation.roomTypeName ? `${e.accommodation.roomTypeName} · ` : ""}1 night`, amount: e.accommodation.totalCost })
      } else if (e.type === "MEAL") {
        // The same estimate as the Trip Cost panel's Suggested Meals
        meals += (e.dining.estimatedCostPerPerson ?? 0) * travelers
      }
    }
    const sum = (xs: Item[]) => xs.reduce((t, x) => t + (x.amount ?? 0), 0)
    const categories: Category[] = [
      { key: "entrance", label: "Entrance Fees", icon: Ticket, status: "Confirmed" as const, items: entrance, subtotal: sum(entrance) },
      ...(own ? [] : [{ key: "transport", label: "Transportation", icon: Bus, status: "Confirmed" as const, items: transport, subtotal: sum(transport) }]),
      ...(activities.length ? [{ key: "activities", label: "Activities", icon: Sparkles, status: "Confirmed" as const, items: activities, subtotal: sum(activities) }] : []),
      ...(stays.length ? [{ key: "stay", label: "Accommodation", icon: BedDouble, status: "Estimated" as const, items: stays, subtotal: sum(stays) }] : []),
    ]
    return { day: d.dayNumber, categories, total: categories.reduce((t, c) => t + c.subtotal, 0), meals }
  })

  const cottageItems: Item[] = cottages.map((c) => ({ label: `${c.label} — ${c.spotName}`, detail: `${itinerary.numberOfDays} day${itinerary.numberOfDays !== 1 ? "s" : ""} × ${peso(c.ratePerDay)}`, amount: c.ratePerDay * itinerary.numberOfDays }))
  const cottageTotal = cottageItems.reduce((t, x) => t + (x.amount ?? 0), 0)
  const trip: Category[] = [
    { key: "cottage", label: "Cottage Rental", icon: Home, status: cottageItems.length ? "Estimated" : "Optional", items: cottageItems, subtotal: cottageTotal, empty: "None selected — add one from the timeline." },
    { key: "other", label: "Other Expenses", icon: Layers, status: "Estimated", subtotal: itinerary.otherExpenses.total, items: [
      { label: "Parking Fees (est.)", amount: itinerary.otherExpenses.parking },
      { label: "Souvenirs / Pasalubong", amount: itinerary.otherExpenses.souvenirs },
      { label: "Contingency Fund", amount: itinerary.otherExpenses.contingency },
    ] },
  ]
  const totals = [
    { label: "Entrance Fees", amount: itinerary.totalEntranceCost },
    { label: "Cottage Rental", amount: cottageTotal },
    ...(own ? [] : [{ label: "Transportation", amount: itinerary.totalTransportCost }]),
    ...(itinerary.totalActivityCost > 0 ? [{ label: "Activities", amount: itinerary.totalActivityCost }] : []),
    ...(itinerary.totalAccommodationCost > 0 ? [{ label: "Accommodation", amount: itinerary.totalAccommodationCost }] : []),
    { label: "Other Expenses", amount: itinerary.otherExpenses.total },
  ]
  const meals = days.reduce((t, d) => t + d.meals, 0)
  return { days, trip, totals, grandTotal, meals, travelers }
}

const STATUS: Record<Status, string> = {
  Confirmed: "bg-[#E8F5EE] text-[#115C35] border-[#cfe9da]",
  Estimated: "bg-amber-50 text-[#D97706] border-amber-200",
  Optional: "bg-stone-100 text-stone-500 border-stone-200",
}

function CategoryCard({ c, printed }: { c: Category; printed: boolean }) {
  return (
    <section aria-label={c.label} className={cn("overflow-hidden rounded-xl border border-stone-200 bg-white", printed && "break-inside-avoid")}>
      <h4 className="flex items-center justify-between gap-2 bg-[#F5F6F5] px-4 py-2">
        <span className="flex items-center gap-2 text-sm font-bold text-[#202520]">
          <c.icon aria-hidden className="h-4 w-4 text-[#115C35]" />{c.label}
          <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS[c.status])}>{c.status}</span>
        </span>
        <span className={cn("text-sm font-bold", c.items.length ? "text-[#202520]" : "text-[#D97706]")}>{c.items.length ? peso(c.subtotal) : "None selected"}</span>
      </h4>
      {c.items.length === 0 ? (
        <p className="px-4 py-2 text-xs italic text-stone-500">{c.empty}</p>
      ) : (
        <table className="w-full table-fixed text-sm">
          <colgroup><col /><col className="w-28" /></colgroup>
          <tbody>
            {c.items.map((r, i) => (
              <tr key={i} className="border-t border-stone-100 align-top">
                <td className="px-4 py-1.5">
                  <span className="text-[#202520]">{r.label}</span>
                  {r.note === "Fare not registered" && <span className="ml-2 inline-block rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500">Fare not registered</span>}
                  {r.detail && <span className="block text-xs text-stone-500">{r.detail}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-1.5 text-right font-medium text-[#202520]">{r.amount == null ? "—" : r.amount === 0 && r.note === "Free" ? "Free" : peso(r.amount)}</td>
              </tr>
            ))}
            <tr className="border-t border-stone-200 bg-[#F5F6F5]/60">
              <td className="px-4 py-1.5 font-semibold text-[#202520]">Subtotal</td>
              <td className="whitespace-nowrap px-4 py-1.5 text-right font-bold text-[#202520]">{peso(c.subtotal)}</td>
            </tr>
          </tbody>
        </table>
      )}
    </section>
  )
}

/** The itemized summary itself — in the View Full Expense Summary window and in the PNG/PDF */
export function ExpenseSummaryBody({ summary, printed = false }: { summary: ReturnType<typeof buildExpenseSummary>; printed?: boolean }) {
  const multi = summary.days.length > 1
  return (
    <div className="space-y-3">
      {summary.days.map((d) => (
        <section key={d.day} aria-label={`Day ${d.day} expenses`} className="space-y-2" {...(printed ? { "data-export-block": "" } : {})}>
          <h3 className="flex items-center justify-between rounded-xl border border-[#cfe9da] bg-[#E8F5EE] px-4 py-2">
            <span className="flex items-center gap-2 text-base font-bold text-[#115C35]"><CalendarDays aria-hidden className="h-4 w-4" />Day {d.day}</span>
            <span className="rounded-full bg-white/80 px-3 py-0.5 text-sm font-bold text-[#115C35]">{peso(d.total)}</span>
          </h3>
          {d.categories.map((c) => <CategoryCard key={c.key} c={c} printed={printed} />)}
          {d.meals > 0 && <p className="px-1 text-xs text-stone-500">Suggested meals ≈ {peso(d.meals)} — not included in the trip total</p>}
        </section>
      ))}
      <section aria-label="Trip-wide expenses" className="space-y-2" {...(printed ? { "data-export-block": "" } : {})}>
        {multi && <h3 className="px-1 pt-1 text-sm font-bold text-[#202520]">For the Whole Trip</h3>}
        {summary.trip.map((c) => <CategoryCard key={c.key} c={c} printed={printed} />)}
      </section>
      {summary.meals > 0 && (
        <p aria-label="Suggested meals" className="flex items-center justify-between rounded-xl border border-stone-200 bg-[#F5F6F5] px-4 py-2 text-sm text-stone-600">
          <span>Suggested Meals <span className="ml-1 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-600">Not included in the trip total</span></span>
          <span className="font-semibold">≈ {peso(summary.meals)}</span>
        </p>
      )}
      <section aria-label="Totals by category" className={cn("rounded-xl border border-[#cfe9da] bg-[#E8F5EE]/50 p-4", printed && "break-inside-avoid")} {...(printed ? { "data-export-block": "" } : {})}>
        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#115C35]"><BarChart3 aria-hidden className="h-4 w-4" />Totals by Category</h3>
        <dl className={cn("grid gap-3 text-center", printed ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6")}>
          {summary.totals.map((r) => (
            <div key={r.label}><dt className="text-xs text-stone-600">{r.label}</dt><dd className="text-base font-bold text-[#202520]">{peso(r.amount)}</dd></div>
          ))}
        </dl>
      </section>
      <p role="status" aria-label="Total estimated trip cost" className="flex items-center justify-between rounded-xl bg-[#115C35] px-5 py-4 text-white" {...(printed ? { "data-export-block": "" } : {})}>
        <span className="text-base font-bold">Grand Total (Estimated)</span>
        <span className="text-2xl font-extrabold">{peso(summary.grandTotal)}</span>
      </p>
    </div>
  )
}
