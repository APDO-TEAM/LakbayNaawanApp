import type { LucideIcon } from "lucide-react"
import { ArrowUp, ArrowDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface MetricCardProps {
  title: string
  value: string | number
  subtitle?: string
  /** Optional — the v4 dashboards use text-only tiles (Revision Report v4 §8). */
  icon?: LucideIcon
  iconColor?: string
  iconBg?: string
  /** Last month vs the month before, e.g. from `trendFrom(series)`. */
  trend?: { value: string; positive: boolean } | null
  /** Monthly values (oldest first) drawn as a faint area chart in the corner. */
  spark?: number[]
  /** Hex color for the sparkline. */
  sparkColor?: string
  className?: string
}

/** % change between the last two months; null when there's nothing to compare. */
export function trendFrom(series: number[] | undefined): { value: string; positive: boolean } | null {
  if (!series || series.length < 2) return null
  const [prev, last] = series.slice(-2)
  if (!prev) return null
  const pct = Math.round(((last - prev) / prev) * 100)
  return { value: `${Math.abs(pct)}%`, positive: pct >= 0 }
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data, 1)
  const w = 120
  const h = 44
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - (v / max) * (h - 4) - 2] as const)
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")
  const id = `spark-${color.replace("#", "")}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="absolute bottom-2 right-3 h-8 w-24" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w} ${h} L0 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeOpacity="0.7" />
    </svg>
  )
}

/** Dashboard stat tile — label, value, trend chip and a faint sparkline (Revision Report v4 §8). */
export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-emerald-600",
  iconBg = "bg-emerald-50",
  trend,
  spark,
  sparkColor = "#059669",
  className,
}: MetricCardProps) {
  return (
    <section aria-label={title} className={cn("relative overflow-hidden rounded-xl border border-stone-200 bg-white p-4", spark && spark.length > 1 && "pb-12", className)}>
      <div className="flex items-start gap-3">
        {Icon && (
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", iconBg)}>
            <Icon className={cn("h-5 w-5", iconColor)} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-stone-500">{title}</p>
            {trend && (
              <span className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold", trend.positive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600")}>
                {trend.positive ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{trend.value}
              </span>
            )}
          </div>
          <p className={cn("mt-1 font-bold text-stone-900 leading-tight break-words", String(value).length > 12 ? "text-base sm:text-lg" : "text-2xl")}>{value}</p>
          {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
        </div>
      </div>
      {spark && spark.length > 1 && <Sparkline data={spark} color={sparkColor} />}
    </section>
  )
}
