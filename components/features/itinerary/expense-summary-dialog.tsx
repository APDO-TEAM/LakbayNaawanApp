"use client"

import { useState } from "react"
import { Wallet } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import { buildExpenseSummary, ExpenseSummaryBody, type CottagePick } from "./expense-summary"

/**
 * View Full Expense Summary (#316, #375): the only detailed expense view — Entrance Fees, Cottage Rental,
 * Transportation, Activities, Accommodation and Other Expenses, itemized with subtotals, the totals by
 * category and the estimated grand total.
 */
export function ExpenseSummaryDialog({ itinerary, cottages, grandTotal }: { itinerary: GeneratedItinerary; cottages: CottagePick[]; grandTotal: number }) {
  const [open, setOpen] = useState(false)
  const summary = buildExpenseSummary(itinerary, cottages, grandTotal)
  return (
    <>
      {/* #375: a solid dark green button, centred white text, no icons */}
      <button type="button" onClick={() => setOpen(true)}
        className="h-11 w-full rounded-xl bg-[#115C35] text-center text-sm font-bold text-white shadow-sm transition hover:bg-[#0d4a2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#115C35] focus-visible:ring-offset-2">
        View Full Expense Summary
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-label="Full Expense Summary" className="max-h-[90vh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-[#202520]"><Wallet className="h-5 w-5 text-[#115C35]" />Full Expense Summary</DialogTitle>
          <DialogDescription>
            {itinerary.numberOfDays}-day trip for {summary.travelers} traveler{summary.travelers === 1 ? "" : "s"}{itinerary.hasOwnVehicle ? " · own vehicle (no fares)" : ""}
          </DialogDescription>
          <ExpenseSummaryBody summary={summary} />
        </DialogContent>
      </Dialog>
    </>
  )
}
