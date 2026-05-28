import { cn } from "@/lib/utils"
import { TrendingUp, AlertTriangle, XCircle } from "lucide-react"
type BudgetStatus = "WITHIN_BUDGET" | "NEAR_LIMIT" | "OVER_BUDGET"
import { formatCurrency } from "@/lib/utils/format"

interface BudgetHealthIndicatorProps {
  budget: number
  estimated: number
  status: BudgetStatus | null
  className?: string
}

const STATUS_CONFIG = {
  WITHIN_BUDGET: {
    icon: TrendingUp,
    label: "Within Budget",
    bar: "bg-emerald-500",
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
  },
  NEAR_LIMIT: {
    icon: AlertTriangle,
    label: "Near Budget Limit",
    bar: "bg-amber-500",
    text: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
  },
  OVER_BUDGET: {
    icon: XCircle,
    label: "Over Budget",
    bar: "bg-red-500",
    text: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-200",
  },
}

export function BudgetHealthIndicator({
  budget,
  estimated,
  status,
  className,
}: BudgetHealthIndicatorProps) {
  if (!status || budget <= 0) return null

  const cfg = STATUS_CONFIG[status]
  const Icon = cfg.icon
  const percent = Math.min(100, Math.round((estimated / budget) * 100))
  const remaining = budget - estimated

  return (
    <div
      className={cn(
        `rounded-2xl border p-4 ${cfg.bg} ${cfg.border}`,
        className
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 ${cfg.text}`} />
          <span className={`text-sm font-semibold ${cfg.text}`}>{cfg.label}</span>
        </div>
        <span className={`text-xs font-medium ${cfg.text}`}>{percent}% used</span>
      </div>

      <div className="h-2 w-full rounded-full bg-white/60 overflow-hidden mb-3">
        <div
          className={`h-full rounded-full transition-all duration-500 ${cfg.bar}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-stone-500">
          Estimated: <span className="font-semibold text-stone-700">{formatCurrency(estimated)}</span>
        </span>
        <span className={remaining < 0 ? "text-red-600 font-semibold" : "text-stone-500"}>
          {remaining < 0 ? "Over by" : "Remaining:"}{" "}
          <span className="font-semibold">
            {formatCurrency(Math.abs(remaining))}
          </span>
        </span>
      </div>
    </div>
  )
}
