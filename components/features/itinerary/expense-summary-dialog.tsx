"use client"

import { useState } from "react"
import { Maximize2, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatCurrency } from "@/lib/utils/format"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"

type Row = { label: string; detail?: string; amount: number; note?: string }

/**
 * View Full Expense Summary (#316): a large, readable view of the trip's costs — each day's transportation
 * fares, entrance fees, activities and stays, then the trip-wide costs and the total estimated trip cost.
 */
export function ExpenseSummaryDialog({ itinerary, cottageTotal, grandTotal }: { itinerary: GeneratedItinerary; cottageTotal: number; grandTotal: number }) {
  const [open, setOpen] = useState(false)
  const ownVehicle = itinerary.hasOwnVehicle
  const days = itinerary.days.map((d) => {
    const rows: Row[] = []
    let meals = 0
    for (const e of d.timeline) {
      if (e.type === "STOP") {
        const s = e.stop
        if (!ownVehicle && (s.transportCostFromPrevious > 0 || s.order === 1 || s.transportFromLabel))
          rows.push({ label: "Transportation", detail: `${s.transportFromLabel || "Previous stop"} → ${s.spot.name}`, amount: ownVehicle ? 0 : s.transportCostFromPrevious, note: s.fareRegistered === false ? "Fare not registered" : undefined })
        rows.push({ label: "Entrance Fee", detail: s.spot.name, amount: s.entranceCost, note: s.entranceCost === 0 ? "Free" : undefined })
        if (s.activityCost > 0) rows.push({ label: "Activities", detail: s.spot.name, amount: s.activityCost })
      } else if (e.type === "ACCOMMODATION_CHECKIN") {
        rows.push({ label: "Accommodation", detail: `${e.accommodation.name}${e.accommodation.roomTypeName ? ` · ${e.accommodation.roomTypeName}` : ""} (1 night)`, amount: e.accommodation.totalCost })
      } else if (e.type === "MEAL") {
        const m = /(\d[\d,]*)/.exec(e.dining.priceRange ?? "")
        meals += m ? Number(m[1].replace(/,/g, "")) : 0
      }
    }
    return { day: d.dayNumber, rows, subtotal: rows.reduce((t, r) => t + r.amount, 0), meals }
  })
  const tripWide: Row[] = [
    ...(cottageTotal > 0 ? [{ label: "Cottage Rental", amount: cottageTotal }] : []),
    { label: "Parking", amount: itinerary.otherExpenses.parking },
    { label: "Souvenirs", amount: itinerary.otherExpenses.souvenirs },
    { label: "Contingency", amount: itinerary.otherExpenses.contingency },
  ]
  const categories: Row[] = [
    { label: "Transportation", amount: ownVehicle ? 0 : itinerary.totalTransportCost },
    { label: "Entrance Fees", amount: itinerary.totalEntranceCost },
    ...(itinerary.totalActivityCost > 0 ? [{ label: "Activities", amount: itinerary.totalActivityCost }] : []),
    ...(itinerary.totalAccommodationCost > 0 ? [{ label: "Accommodation", amount: itinerary.totalAccommodationCost }] : []),
    ...(cottageTotal > 0 ? [{ label: "Cottage Rental", amount: cottageTotal }] : []),
    { label: "Other Expenses", amount: itinerary.otherExpenses.total },
  ]

  return (
    <>
      <Button type="button" variant="outline" className="w-full rounded-xl border-emerald-200 text-emerald-800 hover:bg-emerald-50" onClick={() => setOpen(true)}>
        <Maximize2 className="mr-2 h-4 w-4" />View Full Expense Summary
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-label="Full Expense Summary" className="max-h-[90vh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold"><Wallet className="h-5 w-5 text-emerald-700" />Full Expense Summary</DialogTitle>
          <DialogDescription>
            {itinerary.numberOfDays}-day trip for {itinerary.adultCount + itinerary.childCount + itinerary.seniorCount} traveler{itinerary.adultCount + itinerary.childCount + itinerary.seniorCount === 1 ? "" : "s"}{ownVehicle ? " · own vehicle (no fares)" : ""}
          </DialogDescription>

          <div className="space-y-4">
            {days.map((d) => (
              <section key={d.day} aria-label={`Day ${d.day} expenses`} className="overflow-hidden rounded-xl border border-stone-200">
                <h3 className="flex items-center justify-between bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-900">
                  <span>Day {d.day}</span><span>{formatCurrency(d.subtotal)}</span>
                </h3>
                <table className="w-full table-fixed text-sm">
                  <colgroup><col /><col className="w-28" /></colgroup>
                  <tbody>
                    {d.rows.length === 0 && <tr><td className="px-4 py-2 text-stone-500">No costs this day.</td></tr>}
                    {d.rows.map((r, i) => (
                      <tr key={i} className="border-t border-stone-100 align-top">
                        <td className="px-4 py-2">
                          <span className="font-medium text-stone-800">{r.label}</span>
                          {r.detail && <span className="block break-words text-xs text-stone-600 sm:inline sm:pl-3 sm:text-sm">{r.detail}</span>}
                          {r.note && <span className="ml-0 mt-0.5 inline-block rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500 sm:ml-2">{r.note}</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-right font-semibold text-stone-900">{formatCurrency(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {d.meals > 0 && <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">Suggested meals ≈ {formatCurrency(d.meals)} (not included in the total)</p>}
              </section>
            ))}

            <section aria-label="Trip-wide expenses" className="overflow-hidden rounded-xl border border-stone-200">
              <h3 className="bg-stone-50 px-4 py-2 text-sm font-bold text-stone-900">Other Applicable Costs</h3>
              <table className="w-full text-sm"><tbody>
                {tripWide.map((r) => (
                  <tr key={r.label} className="border-t border-stone-100">
                    <td className="px-4 py-2 font-medium text-stone-800">{r.label}</td>
                    <td className="px-4 py-2 text-right font-semibold text-stone-900">{formatCurrency(r.amount)}</td>
                  </tr>
                ))}
              </tbody></table>
            </section>

            <section aria-label="Totals by category" className="rounded-xl border border-stone-200 p-4">
              <h3 className="mb-2 text-sm font-bold text-stone-900">Totals by Category</h3>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {categories.map((r) => (
                  <div key={r.label} className="flex justify-between border-b border-dashed border-stone-100 py-1"><dt className="text-stone-600">{r.label}</dt><dd className="font-semibold text-stone-900">{formatCurrency(r.amount)}</dd></div>
                ))}
              </dl>
            </section>

            <p role="status" aria-label="Total estimated trip cost" className="flex items-center justify-between rounded-xl bg-[#0f5e2f] px-5 py-4 text-white">
              <span className="text-base font-bold">Total Estimated Trip Cost</span>
              <span className="text-2xl font-extrabold">{formatCurrency(grandTotal)}</span>
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
