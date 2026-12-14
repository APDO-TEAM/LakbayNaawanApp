import { Banknote, Bus, Home, Ticket, UtensilsCrossed, Wallet } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { formatCurrency } from "@/lib/utils/format"
type BudgetStatus = "WITHIN_BUDGET" | "NEAR_LIMIT" | "OVER_BUDGET"

interface CostBreakdownCardProps {
  totalEntranceCost: number
  totalTransportCost: number
  totalEstimatedCost: number
  budget: number
  budgetStatus: BudgetStatus
  groupSize: number
  includeMeals?: boolean
  totalActivityCost?: number
  totalMealCost?: number
  /** Saved before #162: the total still includes the suggested meals */
  mealsInTotal?: boolean
  totalAccommodationCost?: number
}

const STATUS_STYLES: Record<BudgetStatus, string> = {
  WITHIN_BUDGET: "text-emerald-700 bg-emerald-50 border-emerald-200",
  NEAR_LIMIT: "text-amber-700 bg-amber-50 border-amber-200",
  OVER_BUDGET: "text-red-700 bg-red-50 border-red-200",
}

const STATUS_LABELS: Record<BudgetStatus, string> = {
  WITHIN_BUDGET: "Within Budget",
  NEAR_LIMIT: "Near Budget Limit",
  OVER_BUDGET: "Over Budget",
}

export function CostBreakdownCard({
  totalEntranceCost,
  totalTransportCost,
  totalEstimatedCost,
  budget,
  budgetStatus,
  groupSize,
  includeMeals = false,
  totalActivityCost = 0,
  totalMealCost = 0,
  mealsInTotal = false,
  totalAccommodationCost = 0,
}: CostBreakdownCardProps) {
  const remaining = budget - totalEstimatedCost
  // The saved total also covers the flat "other expenses" and any cottage
  // rental, which have no column of their own — shown as the remainder so
  // the lines visibly add up to the total.
  const otherCost = Math.max(
    0,
    Math.round((totalEstimatedCost - totalEntranceCost - totalTransportCost - totalActivityCost - (mealsInTotal ? totalMealCost : 0) - totalAccommodationCost) * 100) / 100
  )

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6">
      <h3 className="font-semibold text-stone-900 mb-4">Cost Breakdown</h3>
      <Separator className="mb-4" />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-stone-600">
            <Banknote className="h-4 w-4 text-emerald-600" />
            Entrance Fees
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-stone-900">
              {formatCurrency(totalEntranceCost)}
            </p>
            {groupSize > 1 && (
              <p className="text-[11px] text-stone-400">
                {formatCurrency(totalEntranceCost / groupSize)}/person
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-stone-600">
            <Bus className="h-4 w-4 text-sky-600" />
            Transportation
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-stone-900">
              {formatCurrency(totalTransportCost)}
            </p>
            <p className="text-[11px] text-stone-400">estimate</p>
          </div>
        </div>

        {totalActivityCost > 0 && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-stone-600">
              <Ticket className="h-4 w-4 text-rose-600" />
              Activities
            </div>
            <p className="text-sm font-semibold text-stone-900">{formatCurrency(totalActivityCost)}</p>
          </div>
        )}

        {(includeMeals || totalMealCost > 0) && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-stone-600">
              <UtensilsCrossed className="h-4 w-4 text-emerald-600" />
              {mealsInTotal ? "Meals" : "Suggested meals"}
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-stone-900">{formatCurrency(totalMealCost)}</p>
              <p className="text-[11px] text-stone-400">{mealsInTotal ? "estimate" : "not in total"}</p>
            </div>
          </div>
        )}

        {totalAccommodationCost > 0 && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-stone-600">
              <Home className="h-4 w-4 text-sky-600" />
              Accommodation
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-stone-900">{formatCurrency(totalAccommodationCost)}</p>
              <p className="text-[11px] text-stone-400">estimate</p>
            </div>
          </div>
        )}

        {otherCost > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-stone-600 pl-6">Other expenses &amp; cottage</p>
            <p className="text-sm font-semibold text-stone-900">{formatCurrency(otherCost)}</p>
          </div>
        )}

        <Separator />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-stone-900">
            <Wallet className="h-4 w-4 text-stone-600" />
            Total Estimated
          </div>
          <p className="text-lg font-bold text-stone-900">
            {formatCurrency(totalEstimatedCost)}
          </p>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-stone-500">Your Budget</p>
          <p className="text-sm font-medium text-stone-700">{formatCurrency(budget)}</p>
        </div>

        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2 text-sm font-medium ${STATUS_STYLES[budgetStatus]}`}
        >
          <span>{STATUS_LABELS[budgetStatus]}</span>
          <span>
            {remaining >= 0
              ? `${formatCurrency(remaining)} remaining`
              : `${formatCurrency(Math.abs(remaining))} over`}
          </span>
        </div>
      </div>

      <p className="text-[11px] text-stone-400 mt-4">
        * All costs are estimates. Actual costs may vary. Transport fares are based on available data.
      </p>
    </div>
  )
}
