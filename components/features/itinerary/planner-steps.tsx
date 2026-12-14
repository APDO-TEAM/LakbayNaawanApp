"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import Image from "@/components/shared/safe-image"
import {
  ArrowLeft, ArrowRight, BedDouble, Bus, CalendarDays, Car, Check, CheckCircle2, ChevronDown, Clock, Footprints,
  Info, Leaf, Loader2, MapPin, Route, Map as MapIcon, Minus, Pencil, Plus, RefreshCw, Search, SlidersHorizontal,
  Users, UtensilsCrossed, X,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { LocationPickerModal } from "@/components/features/itinerary/location-picker-modal"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR, NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import type { TransportType } from "@prisma/client"
import type { PlannerSpot, PlannerStay } from "@/lib/services/planner-options.service"
import type { PlannerAnswers, ScheduleStop } from "./unified-planner"
import { SAME_DAY_MESSAGE, earliestStartDate, manilaParts } from "@/lib/utils/manila-time"

// The three planner steps, in the approved Personalize This Trip design (#216), used by both
// Ready-Made → Personalize This Trip and Choose My Tourist Spots (#218).

type LocalType = Exclude<TransportType, "WALKING">
const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!
const HALL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "municipal-hall")!
const STEPS = ["Tourist Spots", "Trip Details", "Preferences"] as const
/** Personalize This Trip keeps the trip details already given, so it has two steps (#243) */
export const PERSONALIZE_STEPS = ["Tourist Spots", "Preferences"] as const

export interface FlowContext {
  /** Personalizing a Ready-Made theme: its name and value; null for Choose My Tourist Spots */
  theme: { value: string; label: string } | null
}

// ─── Shell: header, stepper, body, footer ───────────────────────────────────

export function StepShell({ step, ctx, subtitle, banner, children, footer, steps = STEPS, fill = false }: {
  step: 0 | 1 | 2; ctx: FlowContext; subtitle: string; banner?: ReactNode; children: ReactNode; footer: ReactNode; steps?: readonly string[]
  /** #374: the body fills the pop-up and its content scrolls inside (one scrollbar, footer always visible) */
  fill?: boolean
}) {
  return (
    <div className={cn("flex max-h-[calc(100dvh-1.5rem)] flex-col", fill && "lg:h-[calc(100dvh-1.5rem)]")}>
      <div className="px-5 pt-4 sm:px-7 sm:pt-5">
        <div className="flex items-center gap-4 pr-8">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-md sm:h-14 sm:w-14">
            {ctx.theme ? <Pencil className="h-6 w-6" /> : <MapIcon className="h-6 w-6" />}
          </span>
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">{ctx.theme ? "Personalize This Trip" : "Choose My Tourist Spots"}</h2>
            <p className={cn("text-sm text-stone-600 sm:text-base", fill && "[@media(max-height:760px)]:hidden")}>{subtitle}</p>
          </div>
        </div>
        <ol aria-label="Planner steps" className="mt-3 flex items-center gap-2 sm:gap-3">
          {steps.map((l, i) => (
            <li key={l} aria-current={i === step ? "step" : undefined} className="flex flex-1 items-center gap-2 last:flex-none sm:gap-3">
              <span className={cn("flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold sm:px-4",
                i === step ? "bg-[#0f5e2f] text-white shadow" : i < step ? "bg-emerald-50 text-emerald-900" : "text-stone-500")}>
                <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-xs",
                  i === step ? "bg-white text-[#0f5e2f]" : i < step ? "text-emerald-700" : "border border-stone-300")}>
                  {i < step ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className={cn(i !== step && "hidden sm:inline")}>{l}</span>
              </span>
              {i < steps.length - 1 && <span aria-hidden className={cn("h-px flex-1", i < step ? "bg-emerald-600" : "bg-stone-200")} />}
            </li>
          ))}
        </ol>
        {banner && <div className={cn("mt-3", fill && "[@media(max-height:760px)]:hidden")}>{banner}</div>}
      </div>
      {/* Phones: the body scrolls as one; desktops: only the list inside scrolls */}
      <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 py-3 sm:px-7", fill && "lg:flex lg:flex-col lg:overflow-hidden")}>{children}</div>
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-stone-100 bg-white px-5 py-3 sm:px-7">{footer}</div>
    </div>
  )
}

export function StepFooter({ step, back, next, disabled, busy, total = 3 }: { step: 0 | 1 | 2; back: { label: string; onClick: () => void }; next: { label: string; onClick: () => void; icon?: ReactNode }; disabled?: boolean; busy?: boolean; total?: number }) {
  return (
    <>
      <button type="button" onClick={back.onClick} disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50">
        <ArrowLeft className="h-4 w-4" />{back.label}
      </button>
      <div className="hidden flex-col items-center gap-1 sm:flex" aria-hidden>
        <span className="text-sm font-medium text-stone-700">Step {step + 1} of {total}</span>
        <span className="flex gap-2">{Array.from({ length: total }, (_, i) => i).map((i) => <span key={i} className={cn("h-2.5 w-2.5 rounded-full", i === step ? "bg-emerald-700" : "bg-stone-300")} />)}</span>
      </div>
      <button type="button" onClick={next.onClick} disabled={disabled || busy}
        className="inline-flex items-center gap-2 rounded-xl bg-[#0f5e2f] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#0b4a25] disabled:opacity-50 sm:text-base">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : next.icon}{next.label}{!next.icon && !busy && <ArrowRight className="h-4 w-4" />}
      </button>
    </>
  )
}

function Banner({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex flex-wrap items-center gap-x-6 gap-y-3 overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-emerald-50/60 to-emerald-100/70 px-4 py-3 sm:px-5">
      {children}
      <svg aria-hidden viewBox="0 0 200 60" className="pointer-events-none absolute -right-2 bottom-0 hidden h-12 w-44 sm:block">
        <path d="M0 60 C 40 50, 70 20, 110 25 S 170 40, 200 15 L200 60 Z" className="fill-emerald-200/70" />
        <path d="M150 60 l10 -28 l10 28 Z M168 60 l8 -20 l8 20 Z" className="fill-emerald-600/60" />
      </svg>
    </div>
  )
}

function ThemeBadge({ label }: { label: string }) {
  return (
    <span className="relative flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 text-white"><Leaf className="h-5 w-5" /></span>
      <span><span className="block text-sm font-semibold text-stone-800">Selected Theme</span><span className="block text-lg font-extrabold text-emerald-900">{label}</span></span>
    </span>
  )
}

// ─── Step 1 — Tourist Spots ──────────────────────────────────────────────────

type SortBy = "name" | "fee"

export function Step1Spots({ ctx, spots, answers: a, set }: { ctx: FlowContext; spots: PlannerSpot[]; answers: PlannerAnswers; set: (p: Partial<PlannerAnswers>) => void }) {
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("All")
  const [sort, setSort] = useState<SortBy>("name")
  // Personalizing a theme: only the destinations assigned to it in Admin → Itinerary Themes
  const pool = useMemo(() => (ctx.theme ? spots.filter((s) => s.themes.includes(ctx.theme!.value)) : spots), [spots, ctx.theme])
  const cats = useMemo(() => ["All", ...[...new Set(pool.map((s) => s.category?.name).filter((c): c is string => !!c))].sort()], [pool])
  const byId = new Map(spots.map((s) => [s.id, s]))
  const fee = (s: PlannerSpot) => s.adultFee ?? s.entryFee ?? 0
  const shown = pool
    .filter((s) => (cat === "All" || s.category?.name === cat) && (!q.trim() || `${s.name} ${s.barangay ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((x, y) => (sort === "fee" ? fee(x) - fee(y) : 0) || x.name.localeCompare(y.name))
  const toggle = (id: string) => set({ spotIds: a.spotIds.includes(id) ? a.spotIds.filter((x) => x !== id) : [...a.spotIds, id], schedule: null, scheduleEdited: false })

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tourist spots…" aria-label="Search tourist spots" className="h-11 rounded-full pl-10" />
      </div>
      <nav aria-label="Categories" className="flex gap-2 overflow-x-auto pb-1">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold", cat === c ? "border-[#0f5e2f] bg-[#0f5e2f] text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-emerald-50")}>{c}</button>
        ))}
      </nav>

      <section aria-label="Selected destinations" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
            <CheckCircle2 className="h-6 w-6 fill-emerald-600 text-white" />Selected Destinations
            <span role="status" className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800"><Check className="h-3.5 w-3.5" />{a.spotIds.length} Spot{a.spotIds.length !== 1 ? "s" : ""} Selected</span>
          </h3>
        </div>
        {a.spotIds.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 px-4 py-3 text-sm text-stone-500">No destinations selected yet. Pick at least one below.</p>
        ) : (
          <ol className="grid gap-2 rounded-2xl bg-emerald-50/60 p-2 sm:grid-cols-2 lg:grid-cols-3">
            {a.spotIds.map((id) => byId.get(id)).filter(Boolean).map((s) => (
              <li key={s!.id} className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-white p-2">
                <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">{s!.coverImage && <Image src={s!.coverImage} alt="" fill sizes="64px" className="object-cover" />}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-stone-900">{s!.name}</span>
                <button type="button" onClick={() => toggle(s!.id)} aria-label={`Remove ${s!.name}`} className="rounded-full p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-label="Available spots" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-900"><MapPin className="h-5 w-5 fill-emerald-700 text-white" />{ctx.theme ? "Available Spots in This Theme" : "Available Tourist Spots"}</h3>
          <label className="flex items-center gap-2 text-sm text-stone-700">Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value as SortBy)} className="rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm">
              <option value="name">Name (A–Z)</option><option value="fee">Entrance fee (low–high)</option>
            </select>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((s) => {
            const on = a.spotIds.includes(s.id)
            const f = s.adultFee ?? s.entryFee
            return (
              <button key={s.id} type="button" aria-pressed={on} aria-label={s.name} onClick={() => toggle(s.id)}
                className={cn("flex items-center gap-3 rounded-xl border p-2 text-left transition", on ? "border-emerald-500 bg-emerald-50/70" : "border-stone-200 bg-white hover:border-emerald-300")}>
                <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100">{s.coverImage && <Image src={s.coverImage} alt="" fill sizes="80px" className="object-cover" />}</span>
                <span className="min-w-0 flex-1 text-xs text-stone-600">
                  <span className="block truncate text-sm font-bold text-stone-900">{s.name}</span>
                  {s.category && <span className="block truncate">{s.category.name}</span>}
                  {s.barangay && <span className="block truncate"><MapPin className="mr-0.5 inline h-3 w-3" />{s.barangay}</span>}
                  <span className="block">{f ? formatCurrency(f) : "Free Entrance"}</span>
                </span>
                <span aria-hidden className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300")}>{on && <Check className="h-4 w-4" />}</span>
              </button>
            )
          })}
          {shown.length === 0 && <p className="col-span-full py-6 text-center text-sm text-stone-500">{pool.length ? "No tourist spots match your search." : "This theme has no destinations yet."}</p>}
        </div>
      </section>
    </div>
  )
}

/** #317: 2 to 4 tourist spots per day */
export const DAY_MIN = 2
export const DAY_MAX = 4

/**
 * Step 2 — Tourist Spots, one day at a time (#317): "Choose Tourist Spots for Day N", 2 to 4 spots, a spot
 * already on another day can't be picked again, and the search, categories and sorting stay. Going back
 * to an earlier day keeps every day's picks.
 */
export function DaySpots({ ctx, spots, answers: a, day, onDay, setDayPicks }: {
  ctx: FlowContext; spots: PlannerSpot[]; answers: PlannerAnswers; day: number
  onDay: (d: number) => void
  setDayPicks: (picks: string[][]) => void
}) {
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("All")
  const [sort, setSort] = useState<SortBy>("name")
  const pool = useMemo(() => (ctx.theme ? spots.filter((s) => s.themes.includes(ctx.theme!.value)) : spots), [spots, ctx.theme])
  const cats = useMemo(() => ["All", ...[...new Set(pool.map((s) => s.category?.name).filter((c): c is string => !!c))].sort()], [pool])
  const fee = (s: PlannerSpot) => s.adultFee ?? s.entryFee ?? 0
  const picks = Array.from({ length: a.days }, (_, i) => a.dayPicks[i] ?? [])
  const mine = picks[day - 1]
  const dayOf = new Map(picks.flatMap((d, i) => d.map((id) => [id, i + 1] as const)))
  const shown = pool
    .filter((s) => (cat === "All" || s.category?.name === cat) && (!q.trim() || `${s.name} ${s.barangay ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((x, y) => (sort === "fee" ? fee(x) - fee(y) : 0) || x.name.localeCompare(y.name))
  const toggle = (id: string) => {
    const next = picks.map((d) => [...d])
    next[day - 1] = mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]
    setDayPicks(next)
  }
  const left = pool.filter((s) => !dayOf.has(s.id)).length
  const canGoTo = (d: number) => d >= 1 && d <= a.days && picks.slice(0, d - 1).every((p) => p.length >= DAY_MIN)

  return (
    <section aria-label={`Day ${day} tourist spots`} className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-3 sm:p-4 lg:min-h-0 lg:flex-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex items-start gap-3">
          <CalendarDays className="mt-1 h-7 w-7 shrink-0 text-emerald-700" />
          <span>
            <span className="block text-lg font-extrabold text-stone-900 sm:text-xl">Choose Tourist Spots for Day {day}</span>
            <span className="block text-sm text-stone-600">Select {DAY_MIN} to {DAY_MAX} tourist spots for this day.</span>
          </span>
        </span>
        <span className="flex items-center gap-2" role="group" aria-label="Days">
          <button type="button" aria-label="Previous day" disabled={day <= 1} onClick={() => onDay(day - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
          <span aria-live="polite" className="rounded-full bg-emerald-50 px-4 py-1.5 text-sm font-bold text-emerald-900">Day {day} of {a.days}</span>
          <button type="button" aria-label="Next day" disabled={!canGoTo(day + 1) || mine.length < DAY_MIN} onClick={() => onDay(day + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 disabled:opacity-40"><ArrowRight className="h-4 w-4" /></button>
        </span>
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
        <div className="relative w-full shrink-0 lg:w-80">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tourist spots…" aria-label="Search tourist spots" className="h-11 rounded-full pl-10" />
        </div>
        <nav aria-label="Categories" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {cats.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
              className={cn("shrink-0 rounded-full border px-3 py-1 text-sm font-semibold", cat === c ? "border-[#0f5e2f] bg-[#0f5e2f] text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-emerald-50")}>{c}</button>
          ))}
        </nav>
        <label className="flex shrink-0 items-center gap-2 text-sm text-stone-700">Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value as SortBy)} className="rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-sm">
            <option value="name">Name (A–Z)</option><option value="fee">Entrance fee (low–high)</option>
          </select>
        </label>
      </div>

      {/* The only scrollbar: the list of spots (#374) */}
      <div className="overflow-x-hidden lg:min-h-[180px] lg:flex-1 lg:overflow-y-auto lg:pr-1">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Available tourist spots" role="group">
        {shown.map((s) => {
          const on = mine.includes(s.id)
          const other = !on ? dayOf.get(s.id) : undefined
          const full = !on && !other && mine.length >= DAY_MAX
          const f = s.adultFee ?? s.entryFee
          return (
            <button key={s.id} type="button" aria-pressed={on} aria-label={s.name} disabled={!!other || full} onClick={() => toggle(s.id)}
              title={other ? `Already chosen for Day ${other}` : full ? `Up to ${DAY_MAX} spots per day` : undefined}
              className={cn("flex h-[84px] min-w-0 items-center gap-3 rounded-xl border-2 p-2 text-left transition disabled:cursor-not-allowed", on ? "border-[#115C35] bg-[#E8F5EE]" : other ? "border-stone-200 bg-stone-50 opacity-60" : "border-stone-200 bg-white hover:border-emerald-300 disabled:opacity-60")}>
              <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100">{s.coverImage && <Image src={s.coverImage} alt="" fill sizes="80px" className="object-cover" />}</span>
              <span className="min-w-0 flex-1 text-xs text-stone-600">
                <span className="block truncate text-sm font-bold text-stone-900">{s.name}</span>
                {s.category && <span className="block truncate">{s.category.name}</span>}
                {s.barangay && <span className="block truncate"><MapPin className="mr-0.5 inline h-3 w-3" />{s.barangay}</span>}
                <span className="block">{f ? formatCurrency(f) : "Free Entrance"}</span>
              </span>
              {other
                ? <span className="shrink-0 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-600">Day {other}</span>
                : <span aria-hidden className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300")}>{on && <Check className="h-4 w-4" />}</span>}
            </button>
          )
        })}
        {shown.length === 0 && <p className="col-span-full py-6 text-center text-sm text-stone-500">{pool.length ? "No tourist spots match your search." : "This theme has no destinations yet."}</p>}
      </div>
      </div>

      {/* Always in view: sticks to the bottom while the spots scroll on phones */}
      <div className="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E8F5EE] px-4 py-2.5 shadow-[0_-6px_12px_rgba(255,255,255,0.9)] lg:static lg:shadow-none">
        <p role="status" aria-label="Selected for this day" className="flex items-center gap-2 font-bold text-emerald-900">
          <CheckCircle2 className="h-5 w-5 fill-emerald-600 text-white" />Selected for Day {day}: {mine.length} spot{mine.length !== 1 ? "s" : ""}
        </p>
        <p className="text-sm text-stone-600">Minimum: {DAY_MIN} <span className="mx-1 text-stone-300">|</span> Maximum: {DAY_MAX}</p>
      </div>
      {mine.length < DAY_MIN && left + mine.length < DAY_MIN && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">There aren&apos;t enough tourist spots left for Day {day}. Go back to Trip Details and choose fewer days.</p>
      )}
    </section>
  )
}

export function Step1Banner({ ctx }: { ctx: FlowContext }) {
  if (!ctx.theme) return null
  return (
    <Banner>
      <ThemeBadge label={ctx.theme.label} />
      <span aria-hidden className="hidden h-10 w-px bg-emerald-200 sm:block" />
      <span className="relative flex items-center gap-2 text-sm text-stone-800"><MapIcon className="h-5 w-5 text-emerald-700" />Select the destinations you want to include in your trip.</span>
    </Banner>
  )
}

// ─── Step 2 — Trip Details ───────────────────────────────────────────────────

const TIMES = Array.from({ length: 29 }, (_, i) => { const m = 6 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` }) // 6:00 AM – 8:00 PM
const DURATIONS = [30, 60, 90, 120, 150, 180, 240, 300, 360]
const fmtTime = (t: string) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` }
const fmtDur = (m: number) => (m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? "s" : ""}`.replace(".5 hr", "½ hr"))
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m }

export function Step2Banner({ ctx, spots, answers: a }: { ctx: FlowContext; spots: PlannerSpot[]; answers: PlannerAnswers }) {
  const names = a.spotIds.map((id) => spots.find((s) => s.id === id)?.name).filter(Boolean) as string[]
  return (
    <Banner>
      {ctx.theme && <><ThemeBadge label={ctx.theme.label} /><span aria-hidden className="hidden h-10 w-px bg-emerald-200 sm:block" /></>}
      <span className="relative flex min-w-0 items-center gap-3">
        <MapPin className="h-6 w-6 shrink-0 text-emerald-700" />
        <span className="min-w-0"><span className="block text-sm font-bold text-stone-900">Chosen Destinations ({names.length})</span>
          <span className="block truncate text-sm text-stone-700">{names.slice(0, 3).join(" • ")}{names.length > 3 ? ` • … (${names.length - 3} more)` : ""}</span></span>
      </span>
    </Banner>
  )
}

function Card({ icon: Icon, title, subtitle, action, children }: { icon: typeof Clock; title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <span className="flex items-start gap-3"><Icon className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" /><span><span className="block text-lg font-extrabold text-stone-900">{title}</span>{subtitle && <span className="block text-sm text-stone-500">{subtitle}</span>}</span></span>
        {action}
      </div>
      {children}
    </section>
  )
}

function Counter({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="space-y-1">
      <span className="block text-sm text-stone-700">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 disabled:opacity-40"><Minus className="h-4 w-4" /></button>
        <span aria-label={`${label} count`} className="w-6 text-center font-bold tabular-nums">{value}</span>
        <button type="button" aria-label={`More ${label}`} disabled={value >= 200} onClick={() => onChange(value + 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 disabled:opacity-40"><Plus className="h-4 w-4" /></button>
      </span>
    </div>
  )
}

export function Step2Trip({ spots, answers: a, set, onAutoSchedule, scheduling, scheduleNotes, onDaysChange, tripOnly = false, mode = tripOnly ? "trip" : "both" }: {
  spots: PlannerSpot[]; answers: PlannerAnswers; set: (p: Partial<PlannerAnswers>) => void
  onAutoSchedule: () => void; scheduling: boolean; scheduleNotes: string[]
  /** A new number of days: the parent re-spreads an automatic schedule over them */
  onDaysChange: (days: number) => void
  /** Ready-Made Itinerary (#243): only the trip details — the theme picks the destinations */
  tripOnly?: boolean
  /** #317: Choose My Tourist Spots shows Trip Details first (Step 1) and Schedule & Visit Time on its own (Step 2) */
  mode?: "trip" | "schedule" | "both"
}) {
  const [openDay, setOpenDay] = useState(1)
  const [mapOpen, setMapOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState<string | null>(null)
  const byId = new Map(spots.map((s) => [s.id, s]))
  // #407: today only while there's still time for a trip (Philippine time); a date that's no longer
  // possible (the planner was left open, or a plan from an earlier day) moves to the first one that is
  const firstDate = earliestStartDate(manilaParts(new Date()))
  const todayClosed = firstDate !== manilaParts(new Date()).date
  // #413: the message explains why today can't be used, so it stays only until a valid date is chosen
  const [dateNote, setDateNote] = useState(todayClosed)
  useEffect(() => {
    if (a.startDate < firstDate) set({ startDate: firstDate })
  }, [a.startDate, firstDate, set])
  const showDateNote = todayClosed && dateNote

  function setDays(days: number) {
    // Fewer days never drops a spot: anything past the last day moves onto it
    const schedule = a.schedule?.map((s) => (s.dayNumber > days ? { ...s, dayNumber: days } : s)) ?? null
    set({ days, overnight: days === 1 ? false : a.overnight, schedule: renumber(schedule) })
    onDaysChange(days)
  }
  function setStart(choice: string) {
    setLocError(null)
    if (choice === "bus-terminal") set({ start: { choice, label: TERMINAL.label, lat: TERMINAL.lat, lng: TERMINAL.lng } })
    else if (choice === "municipal-hall") set({ start: { choice, label: HALL.label, lat: HALL.lat, lng: HALL.lng } })
    else if (choice === "map") setMapOpen(true)
    else if (choice === "gps") {
      if (!navigator.geolocation) { setLocError("Your browser can't share your location. Choose a starting point instead."); return }
      setLocating(true)
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        setLocating(false)
        if (!isWithinNaawan(coords.latitude, coords.longitude)) { setLocError(NAAWAN_BOUNDARY_ERROR); return }
        set({ start: { choice: "gps", label: "My Current Location", lat: coords.latitude, lng: coords.longitude } })
      }, () => { setLocating(false); setLocError("We couldn't get your location. Allow location access or choose a starting point.") }, { enableHighAccuracy: true, timeout: 10000 })
    }
  }
  function edit(spotId: string, patch: Partial<ScheduleStop>) {
    set({ schedule: renumber(a.schedule!.map((s) => (s.spotId === spotId ? { ...s, ...patch, edited: true } : s))), scheduleEdited: true })
  }

  const days = Array.from({ length: a.days }, (_, i) => i + 1)
  const dayStops = (d: number) => (a.schedule ?? []).filter((s) => s.dayNumber === d).sort((x, y) => x.order - y.order)
  const dayHours = (d: number) => {
    const st = dayStops(d)
    if (!st.length) return 0
    return (toMin(st[st.length - 1].arrivalTime) + st[st.length - 1].durationMinutes - toMin(st[0].arrivalTime)) / 60
  }
  const avg = days.length ? Math.round(days.reduce((s, d) => s + dayHours(d), 0) / days.length) : 0

  return (
    <div className={cn("grid gap-4", mode === "both" && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]")}>
      {mode !== "schedule" && <Card icon={CalendarDays} title="Trip Details" subtitle="Set the basic details of your trip.">
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-bold text-stone-900">Number of Days</span>
            <select aria-label="Number of Days" value={a.days} onChange={(e) => setDays(Number(e.target.value))} className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm">
              {Array.from({ length: 7 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d} Day{d > 1 ? "s" : ""}</option>)}
            </select>
          </label>
          {a.days > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50/70 p-3">
              <span className="flex items-start gap-2"><BedDouble className="mt-0.5 h-5 w-5 text-emerald-700" /><span><span className="block text-sm font-bold text-stone-900">Will you stay overnight?</span><span className="block text-xs text-stone-600">{a.overnight ? "This adds accommodation options to your trip." : "You'll return to your starting point each day."}</span></span></span>
              <span role="group" aria-label="Stay overnight" className="flex gap-2">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" aria-pressed={a.overnight === v} aria-label={`Stay overnight: ${v ? "Yes" : "No"}`} onClick={() => set({ overnight: v })}
                    className={cn("rounded-full px-5 py-1.5 text-sm font-semibold", a.overnight === v ? "bg-[#0f5e2f] text-white" : "border border-stone-300 bg-white text-stone-700")}>{v ? "Yes" : "No"}</button>
                ))}
              </span>
            </div>
          )}
          <div>
            <span className="flex items-center gap-2 text-sm font-bold text-stone-900"><Users className="h-4 w-4 text-emerald-700" />Number of Travelers <span className="font-normal text-stone-500">({a.adults + a.children + a.seniors} total)</span></span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Counter label="Adults" value={a.adults} min={1} onChange={(adults) => set({ adults })} />
              <Counter label="Children" value={a.children} min={0} onChange={(children) => set({ children })} />
              <Counter label="Seniors/PWD" value={a.seniors} min={0} onChange={(seniors) => set({ seniors })} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="flex items-center gap-1.5 text-sm font-bold text-stone-900"><MapPin className="h-4 w-4 text-emerald-700" />Starting Point</span>
              <select aria-label="Starting Point" value={a.start.choice} onChange={(e) => setStart(e.target.value)} className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm">
                <option value="bus-terminal">{TERMINAL.label}</option>
                <option value="municipal-hall">{HALL.label}</option>
                <option value="map">{a.start.choice === "map" ? a.start.label : "Another Location Within Naawan…"}</option>
                <option value="gps">{a.start.choice === "gps" ? "My Current Location" : "Use My Current Location"}</option>
              </select>
              {locating && <span className="flex items-center gap-1 text-xs text-stone-500"><Loader2 className="h-3 w-3 animate-spin" />Finding your location…</span>}
              {locError && <span role="alert" className="block text-xs font-medium text-red-600">{locError}</span>}
            </label>
            <label className="block space-y-1">
              <span className="flex items-center gap-1.5 text-sm font-bold text-stone-900"><CalendarDays className="h-4 w-4 text-emerald-700" />Travel Date</span>
              {/* #407: today can't be picked once there's no time left for a trip (Philippine time) */}
              <Input type="date" aria-label="Travel Date" value={a.startDate} min={firstDate} aria-describedby={showDateNote ? "travel-date-note" : undefined}
                onChange={(e) => {
                  if (!e.target.value) return
                  const tooEarly = e.target.value < firstDate
                  setDateNote(tooEarly)
                  set({ startDate: tooEarly ? firstDate : e.target.value })
                }}
                // Opening the date picker is choosing a date: only valid days can be picked there
                onClick={() => setDateNote(false)}
                className="h-11 rounded-xl" />
              {showDateNote && <span id="travel-date-note" role="note" className="block text-xs font-medium text-[#D97706]">{SAME_DAY_MESSAGE}</span>}
            </label>
          </div>
          <p className="flex items-start gap-2 rounded-xl bg-emerald-50/70 p-3 text-sm text-stone-700"><Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /><span><strong>Note:</strong> {tripOnly
            ? "The destinations come from your chosen theme and are arranged for you. You can personalize them after."
            : mode === "trip"
              ? `Next, you'll choose 2 to 4 tourist spots for each of your ${a.days} day${a.days > 1 ? "s" : ""}.`
              : "The schedule is based on your selected tourist spots. You can adjust the arrival time and visit length of each one."}</span></p>
        </div>
        <LocationPickerModal open={mapOpen} onClose={() => setMapOpen(false)} initialLat={a.start.lat} initialLng={a.start.lng}
          onConfirm={(label, lat, lng) => {
            if (!isWithinNaawan(lat, lng)) { setLocError(NAAWAN_BOUNDARY_ERROR); return }
            setLocError(null)
            set({ start: { choice: "map", label: label.slice(0, 120), lat, lng } })
          }} />
      </Card>}

      {mode !== "trip" && <Card icon={Clock} title="Schedule & Visit Time" subtitle={`Review and adjust the schedule for your ${a.days}-day trip.`}
        action={
          <button type="button" onClick={onAutoSchedule} disabled={scheduling}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">
            {scheduling ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Auto Set Schedule
          </button>
        }>
        {!a.schedule ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500"><Loader2 className="h-5 w-5 animate-spin" />Setting your schedule…</div>
        ) : (
          <div className="space-y-2">
            {days.map((d) => {
              const st = dayStops(d)
              const open = mode === "schedule" || openDay === d
              return (
                <section key={d} aria-label={`Day ${d}`} className="rounded-xl border border-stone-200">
                  <button type="button" aria-expanded={open} onClick={() => setOpenDay(open ? 0 : d)} className={cn("flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5", open && "bg-emerald-50")}>
                    <span className="flex items-center gap-2 font-bold text-stone-900"><CalendarDays className="h-5 w-5 text-emerald-700" />Day {d}</span>
                    <span className="flex items-center gap-2 text-sm text-stone-600">{st.length} Destination{st.length !== 1 ? "s" : ""}<ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} /></span>
                  </button>
                  {open && (
                    <ol className="divide-y divide-stone-100 px-2 pb-2">
                      {st.length === 0 && <li className="px-2 py-3 text-sm text-stone-500">No destinations on this day.</li>}
                      {st.map((s, i) => {
                        const spot = byId.get(s.spotId)
                        return (
                          <li key={s.spotId} aria-label={spot?.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold text-emerald-800">{i + 1}</span>
                            <span className="relative h-10 w-14 overflow-hidden rounded-lg bg-stone-100">{spot?.coverImage && <Image src={spot.coverImage} alt="" fill sizes="56px" className="object-cover" />}</span>
                            <span className="min-w-0 flex-1 basis-32 text-sm font-bold text-stone-900">{spot?.name}</span>
                            <span className="flex items-end gap-2">
                            <label className="text-xs text-stone-500">Arrival
                              <select aria-label={`Arrival at ${spot?.name}`} value={s.arrivalTime} onChange={(e) => edit(s.spotId, { arrivalTime: e.target.value })} className="mt-0.5 block rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm text-stone-900">
                                {(TIMES.includes(s.arrivalTime) ? TIMES : [s.arrivalTime, ...TIMES]).map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                              </select>
                            </label>
                            <label className="text-xs text-stone-500">Duration
                              <select aria-label={`Visit length at ${spot?.name}`} value={s.durationMinutes} onChange={(e) => edit(s.spotId, { durationMinutes: Number(e.target.value) })} className="mt-0.5 block rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm text-stone-900">
                                {(DURATIONS.includes(s.durationMinutes) ? DURATIONS : [s.durationMinutes, ...DURATIONS]).map((m) => <option key={m} value={m}>{fmtDur(m)}</option>)}
                              </select>
                            </label>
                            </span>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </section>
              )
            })}
            {scheduleNotes.length > 0 && (
              <ul role="alert" className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{scheduleNotes.map((n) => <li key={n}>{n}</li>)}</ul>
            )}
            <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900"><Clock className="h-4 w-4" />Estimated Trip Time: ~{avg} hrs/day</p>
          </div>
        )}
      </Card>}
    </div>
  )
}

/** Orders each day by arrival time, so changing a time moves the stop to its place */
function renumber(schedule: ScheduleStop[] | null): ScheduleStop[] | null {
  if (!schedule) return null
  const out: ScheduleStop[] = []
  for (const d of [...new Set(schedule.map((s) => s.dayNumber))].sort((x, y) => x - y)) {
    schedule.filter((s) => s.dayNumber === d).sort((x, y) => toMin(x.arrivalTime) - toMin(y.arrivalTime) || x.order - y.order).forEach((s, i) => out.push({ ...s, order: i + 1 }))
  }
  return out
}

// ─── Step 3 — Preferences ────────────────────────────────────────────────────

export function Step3Banner({ ctx, answers: a }: { ctx: FlowContext; answers: PlannerAnswers }) {
  const travelers = [a.adults && `${a.adults} Adult${a.adults > 1 ? "s" : ""}`, a.children && `${a.children} Child${a.children > 1 ? "ren" : ""}`, a.seniors && `${a.seniors} Senior${a.seniors > 1 ? "s" : ""}/PWD`].filter(Boolean).join(", ")
  const item = (Icon: typeof Clock, label: string, value: string) => (
    <span className="relative flex items-center gap-2"><Icon className="h-6 w-6 text-emerald-700" /><span><span className="block text-sm font-bold text-stone-900">{label}</span><span className="block text-sm text-stone-700">{value}</span></span></span>
  )
  return (
    <Banner>
      {ctx.theme && <ThemeBadge label={ctx.theme.label} />}
      {item(CalendarDays, "Trip", `${a.days} Day${a.days > 1 ? "s" : ""}${a.days > 1 ? (a.overnight ? " (With Overnight)" : " (Day Trips)") : ""}`)}
      {item(Users, "Travelers", travelers)}
      {item(MapPin, "Starting Point", a.start.label)}
    </Banner>
  )
}

export function Step3Prefs({ answers: a, set, rideTypes, stays, showRouteOrder = true }: { answers: PlannerAnswers; set: (p: Partial<PlannerAnswers>) => void; rideTypes: LocalType[]; stays: PlannerStay[]; showRouteOrder?: boolean }) {
  const [more, setMore] = useState(!!a.budget)
  const [pickStay, setPickStay] = useState(false)
  const stay = stays.find((s) => s.id === a.stayId) ?? null
  const localTypes: { v: LocalType | null; l: string }[] = [{ v: null, l: "Any" }, ...rideTypes.map((v) => ({ v, l: TRANSPORT_TYPE_LABELS[v] }))]

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        {showRouteOrder && (
          <Card icon={Route} title="Route Order Preference" subtitle="Choose how your destinations should be arranged.">
            <RouteOrderPicker value={a.priority} onChange={(v) => set({ priority: v, priorityChosen: true })} compact />
          </Card>
        )}
        <Card icon={Bus} title="Preferred Transportation" subtitle="Choose how you'll get around during the trip.">
          <div className="grid grid-cols-3 gap-2">
            {[
              { v: "LOCAL" as const, icon: Bus, l: "Local Transportation" }, { v: "OWN" as const, icon: Car, l: "Own Vehicle" }, { v: "WALKING" as const, icon: Footprints, l: "Walking" },
            ].map(({ v, icon: Icon, l }) => (
              <button key={v} type="button" aria-pressed={a.transport === v} aria-label={l} onClick={() => set({ transport: v })}
                className={cn("flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-sm font-semibold", a.transport === v ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-stone-200 bg-white text-stone-700")}>
                <Icon className="h-5 w-5" />{l}
              </button>
            ))}
          </div>
          {a.transport === "LOCAL" && (
            <div className="mt-3">
              <span className="text-sm text-stone-700">Vehicle Type (for Local Transportation)</span>
              <div role="group" aria-label="Type of local transportation" className="mt-1.5 flex flex-wrap gap-2">
                {localTypes.map(({ v, l }) => (
                  <button key={l} type="button" aria-pressed={a.localType === v} onClick={() => set({ localType: v })}
                    className={cn("rounded-full border px-4 py-1 text-sm font-semibold", a.localType === v ? "border-[#0f5e2f] bg-[#0f5e2f] text-white" : "border-stone-300 text-stone-700 hover:bg-emerald-50")}>{l}</button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card icon={UtensilsCrossed} title="Include Nearby Meal Recommendations" subtitle="Get breakfast, lunch, and dinner suggestions near your destinations."
          action={<Switch checked={a.meals} onCheckedChange={(meals) => set({ meals })} aria-label="Include Nearby Meal Recommendations" />}>
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-sm text-stone-700"><Info className="h-4 w-4 text-emerald-700" />Suggestions only — meal prices are not added to your trip cost.</p>
        </Card>
        {a.days > 1 && a.overnight && (
          <Card icon={BedDouble} title="Accommodation Preferences" subtitle="Select accommodation for your overnight stay."
            action={<Switch checked={!!a.stayId || a.stayAuto} onCheckedChange={(on) => set(on ? { stayAuto: true } : { stayId: null, stayAuto: false })} aria-label="Include accommodation" />}>
            {(a.stayId || a.stayAuto) && (
              <div className="space-y-2">
                {stay ? (
                  <div className="flex items-center gap-3 rounded-xl bg-emerald-50/70 p-2">
                    <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-stone-100">{stay.coverImage && <Image src={stay.coverImage} alt="" fill sizes="96px" className="object-cover" />}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-bold text-stone-900">{stay.name}</span>
                      {stay.barangay && <span className="block text-xs text-stone-600"><MapPin className="mr-0.5 inline h-3 w-3" />{stay.barangay}, Naawan</span>}
                      {stay.room && <span className="block text-xs text-stone-600">{stay.room.name} · {stay.room.capacity} Pax · {formatCurrency(stay.room.pricePerNight)} / night</span>}
                    </span>
                    <button type="button" onClick={() => setPickStay(!pickStay)} className="rounded-xl border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800">Change</button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/70 px-3 py-2 text-sm text-stone-700">
                    <span>We&apos;ll suggest a place that fits your group.</span>
                    <button type="button" onClick={() => setPickStay(!pickStay)} className="rounded-xl border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800">Choose</button>
                  </div>
                )}
                {pickStay && (
                  <ul role="listbox" aria-label="Accommodations" className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-stone-200 p-1">
                    {stays.map((s) => (
                      <li key={s.id} role="option" aria-selected={s.id === a.stayId}>
                        <button type="button" onClick={() => { set({ stayId: s.id, stayAuto: false }); setPickStay(false) }} className={cn("flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-emerald-50", s.id === a.stayId && "bg-emerald-50 font-semibold")}>
                          <span>{s.name}</span><span className="text-xs text-stone-500">{s.room ? `${formatCurrency(s.room.pricePerNight)} / night` : ""}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>
        )}
        <section aria-label="More Preferences" className="rounded-2xl border border-stone-200 bg-white shadow-sm">
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center justify-between px-4 py-3 sm:px-5">
            <span className="flex items-center gap-2 font-extrabold text-stone-900"><SlidersHorizontal className="h-5 w-5 text-emerald-700" />More Preferences <span className="font-normal text-stone-500">(Optional)</span></span>
            <ChevronDown className={cn("h-4 w-4 transition", more && "rotate-180")} />
          </button>
          {more && (
            <div className="grid gap-3 border-t border-stone-100 p-4 sm:grid-cols-2 sm:p-5">
              <label className="block space-y-1 text-sm">
                <span className="font-bold text-stone-900">Total Trip Budget</span>
                <Input type="number" inputMode="numeric" min={0} value={a.budget} placeholder="Enter your budget (e.g., 5,000)" aria-label="Total trip budget"
                  onChange={(e) => set({ budget: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })} className="rounded-full" />
              </label>
              <p className="flex items-start gap-2 rounded-xl bg-emerald-50/70 p-3 text-xs text-stone-700"><Info className="h-4 w-4 shrink-0 text-emerald-700" />Compares with the estimated trip cost (excludes meal recommendations).</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

// ─── Route Order Preference (#265) ──────────────────────────────────────────

export const ROUTE_ORDER_OPTIONS = [
  { v: "NEARBY_FIRST" as const, t: "Nearby First", d: "Arrange destinations from nearest to farthest from Naawan Bus Terminal." },
  { v: "FARTHEST_FIRST" as const, t: "Farthest First", d: "Arrange destinations from farthest to nearest from Naawan Bus Terminal." },
]

/** Two choices, measured from the Naawan Bus Terminal; replaces Save Money / Save Time. */
export function RouteOrderPicker({ value, onChange, compact = false }: { value: PlannerAnswers["priority"]; onChange: (v: PlannerAnswers["priority"]) => void; compact?: boolean }) {
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Route Order Preference" className="grid gap-3 sm:grid-cols-2">
        {ROUTE_ORDER_OPTIONS.map(({ v, t, d }) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={t} onClick={() => onChange(v)}
            className={cn("relative rounded-2xl border-2 text-left transition", compact ? "p-3" : "p-4 sm:p-5", value === v ? "border-emerald-600 bg-emerald-50" : "border-stone-200 bg-white hover:border-emerald-300")}>
            <span aria-hidden className={cn("absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border-2", value === v ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300")}>{value === v && <Check className="h-3.5 w-3.5" />}</span>
            <Route aria-hidden className={cn("text-emerald-700", compact ? "h-6 w-6" : "h-9 w-9")} strokeWidth={1.8} />
            <span className={cn("mt-1 block font-extrabold text-stone-900", compact ? "text-base" : "text-xl")}>{t}</span>
            <span className="block text-sm text-stone-600">{d}</span>
          </button>
        ))}
      </div>
      <p className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-sm text-stone-700">
        <Info aria-hidden className="h-4 w-4 shrink-0 text-emerald-700" /><span><strong>Note:</strong> The selected option updates route order, travel time, and transportation costs.</span>
      </p>
    </div>
  )
}
