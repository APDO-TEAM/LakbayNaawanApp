import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * "Welcome, Admin Amythes!" / "Welcome, Manager Marivic!" — the name comes from the
 * logged-in account (Revision Report v4 §8).
 */
export function DashboardGreeting({ role, name, description, children }: { role: "Admin" | "Manager"; name?: string | null; description: string; children?: ReactNode }) {
  // "System Admin" → "System"; role words in the account name aren't repeated
  const first = name?.trim().split(/\s+/).find((w) => !/^(admin|administrator|manager)$/i.test(w))
  const today = new Date().toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" })
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-2xl border border-stone-200 bg-gradient-to-r from-white via-white to-emerald-50/70 px-5 py-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">Welcome, {role}{first ? ` ${first}` : ""}!</h1>
        <p className="mt-0.5 text-sm text-stone-500">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        {children}
        <p className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600">{today}</p>
      </div>
    </header>
  )
}

/** One compact dashboard panel: bold title, optional subtitle and action on the right. */
export function Panel({ title, subtitle, action, children, className, bodyClassName }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section aria-label={title} className={cn("rounded-xl border border-stone-200 bg-white", className)}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
          {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className={cn("p-4 pt-3", bodyClassName)}>{children}</div>
    </section>
  )
}

const SENTIMENT_STYLE = {
  POSITIVE: "bg-emerald-50 text-emerald-700",
  NEUTRAL: "bg-orange-50 text-orange-700",
  NEGATIVE: "bg-red-50 text-red-700",
} as const

/** Positive = green, Neutral = orange, Negative = red (kept from the original dashboard). */
export function SentimentTag({ sentiment }: { sentiment: string }) {
  const s = (sentiment in SENTIMENT_STYLE ? sentiment : "NEUTRAL") as keyof typeof SENTIMENT_STYLE
  return <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide", SENTIMENT_STYLE[s])}>{s.toLowerCase()}</span>
}

export function SourceTag({ source }: { source: string }) {
  return (
    <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide", source === "QR" ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-600")}>
      {source === "QR" ? "QR" : "Manual"}
    </span>
  )
}

/** A compact row in Recent Visitors / Recent Feedback. */
export function ActivityRow({ initial, title, meta, right }: { initial: string; title: ReactNode; meta: ReactNode; right: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-800">{initial.charAt(0).toUpperCase() || "?"}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">{title}</p>
        <p className="truncate text-xs text-stone-500">{meta}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">{right}</div>
    </li>
  )
}
