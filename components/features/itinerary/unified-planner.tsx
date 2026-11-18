"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import {
  ArrowLeft, ArrowRight, Bus, Car, Check, ChevronDown, Clock, Crosshair, Footprints, Landmark, Loader2, MapPin,
  Minus, PiggyBank, Plus, Search, Sparkles, UtensilsCrossed, X, Map as MapIcon, Wand2, MapPinned, CheckCircle2,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { LocationPickerModal } from "@/components/features/itinerary/location-picker-modal"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR, NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import type { ThemeValue } from "@/lib/constants/itinerary-themes"
import type { GenerateItineraryInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import type { PlannerSpot, PlannerTheme } from "@/lib/services/planner-options.service"
import type { Priority } from "@/lib/services/route-optimizer"
import type { TransportType } from "@prisma/client"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { getPlannerOptionsAction, planFromSpotsAction, previewThemeAction, recalculateItineraryAction } from "@/app/(public)/itinerary/actions"

// The unified Plan My Itinerary pop-up (#162): one entry, two ways to plan —
//   Ready-Made Itinerary: pick an Admin theme → its prepared plan right away, no questions.
//   Choose My Tourist Spots: pick places → Panel 1 "Tell Us About Your Trip" → Panel 2
//   "Make Your Trip Your Way" → the system works out the visiting order.

export type PlannerScreen = "method" | "themes" | "spots" | "trip" | "prefs"
type TransportChoice = "LOCAL" | "OWN" | "WALKING"
/** A public ride type registered in Admin → Transportation Fare Routes (#215) */
type LocalType = Exclude<TransportType, "WALKING">
type StartChoice = "bus-terminal" | "municipal-hall" | "map" | "gps"

export interface PlannerAnswers {
  spotIds: string[]
  /** Kept when personalizing a ready-made theme */
  theme: ThemeValue
  days: number
  overnight: boolean
  adults: number
  children: number
  seniors: number
  start: { choice: StartChoice; label: string; lat: number; lng: number }
  priority: Priority
  transport: TransportChoice
  localType: LocalType | null
  meals: boolean
  /** "" = no budget */
  budget: string
  startDate: string
}

export type PlannerResult =
  | { kind: "ready-made"; theme: ThemeValue; itinerary: GeneratedItinerary; tripDetails: GenerateItineraryInput }
  /** planToken: the guest's plan once it counts (undefined when only edited) */
  | { kind: "spots"; answers: PlannerAnswers; itinerary: GeneratedItinerary; tripDetails: GenerateItineraryInput; keptOrder?: boolean; planToken?: string | null }

const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!
const HALL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "municipal-hall")!
const MAX_DAYS = 7

const todayLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date())

export function defaultAnswers(over: Partial<PlannerAnswers> = {}): PlannerAnswers {
  return {
    spotIds: [], theme: "COMPLETE_CIRCUIT", days: 1, overnight: false, adults: 1, children: 0, seniors: 0,
    start: { choice: "bus-terminal", label: TERMINAL.label, lat: TERMINAL.lat, lng: TERMINAL.lng },
    priority: "SAVE_MONEY", transport: "LOCAL", localType: null, meals: false, budget: "", startDate: todayLocal(),
    ...over,
  }
}

/** The planner's answers rebuilt from a plan's trip details (Edit trip details, Personalize This Trip). */
export function answersFromTrip(t: GenerateItineraryInput | Omit<GenerateItineraryInput, "theme">, spotIds: string[], over: Partial<PlannerAnswers> = {}): PlannerAnswers {
  const lat = t.startingLat ?? TERMINAL.lat, lng = t.startingLng ?? TERMINAL.lng
  const near = (p: { lat: number; lng: number }) => Math.abs(p.lat - lat) < 1e-4 && Math.abs(p.lng - lng) < 1e-4
  const choice: StartChoice = near(TERMINAL) ? "bus-terminal" : near(HALL) ? "municipal-hall" : "map"
  const pt = t.preferredTransport
  return defaultAnswers({
    spotIds, days: t.numberOfDays, overnight: !!t.includeAccommodation && t.numberOfDays > 1,
    adults: t.adultCount, children: t.childCount ?? 0, seniors: t.seniorCount ?? 0,
    start: { choice, label: t.startingLocation, lat, lng },
    transport: t.hasOwnVehicle ? "OWN" : pt === "WALKING" ? "WALKING" : "LOCAL",
    localType: pt && pt !== "WALKING" ? pt : null,
    meals: !!t.includeMeals, budget: t.budget > 0 ? String(t.budget) : "", startDate: t.startDate,
    ...("theme" in t ? { theme: t.theme as ThemeValue } : {}),
    ...over,
  })
}

export function tripDetailsFrom(a: PlannerAnswers): GenerateItineraryInput {
  return {
    theme: a.theme,
    startDate: a.startDate,
    startingLocation: a.start.label,
    startingLat: a.start.lat,
    startingLng: a.start.lng,
    numberOfDays: a.days,
    adultCount: a.adults, childCount: a.children, seniorCount: a.seniors,
    budget: Number(a.budget) > 0 ? Math.round(Number(a.budget)) : 0,
    preferredTransport: a.transport === "WALKING" ? "WALKING" : a.transport === "LOCAL" ? a.localType ?? undefined : undefined,
    hasOwnVehicle: a.transport === "OWN",
    includeMeals: a.meals,
    includeCottage: false,
    // Overnight only applies to trips of 2+ days; "No" never adds lodging
    includeAccommodation: a.overnight && a.days > 1,
    pace: "BALANCED",
  }
}

interface UnifiedPlannerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where the pop-up opens (method choice by default) */
  screen: PlannerScreen
  onScreenChange: (s: PlannerScreen) => void
  answers: PlannerAnswers
  onAnswersChange: (a: PlannerAnswers) => void
  onPlanned: (r: PlannerResult) => void
  /** Customize My Trip (#162): the plan being edited. Its stop order is kept unless the spots, days or priority change. */
  current?: { picks: { spotId: string; dayNumber: number }[]; days: number; priority: Priority | null } | null
  /** The guest's plan on screen (#162): generating from it edits that plan */
  planToken?: string | null
  /** A guest who used the free plan tried to make another one */
  onSignInRequired?: () => void
}

/** Whether a customization keeps the tourist's own stop order (no re-optimizing). */
export function keepsOrder(a: PlannerAnswers, current: UnifiedPlannerProps["current"]) {
  if (!current) return false
  const ids = new Set(current.picks.map((p) => p.spotId))
  return a.days === current.days && (current.priority == null || a.priority === current.priority)
    && a.spotIds.length === ids.size && a.spotIds.every((id) => ids.has(id))
}

export function UnifiedPlanner({ open, onOpenChange, screen, onScreenChange, answers, onAnswersChange, onPlanned, current, planToken, onSignInRequired }: UnifiedPlannerProps) {
  const [options, setOptions] = useState<{ themes: PlannerTheme[]; spots: PlannerSpot[]; rideTypes: LocalType[] } | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null) // theme value or "generate"
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<PlannerAnswers>) => onAnswersChange({ ...answers, ...patch })

  useEffect(() => {
    if (!open || options) return
    let live = true
    getPlannerOptionsAction().then((r) => {
      if (!live) return
      if (r.success) setOptions(r.data)
      else setLoadError(r.error)
    })
    return () => { live = false }
  }, [open, options])

  async function previewTheme(theme: ThemeValue) {
    setBusy(theme); setError(null)
    const r = await previewThemeAction({ theme })
    setBusy(null)
    if (!r.success) { setError(r.error); return }
    onPlanned({ kind: "ready-made", theme, itinerary: { ...r.data.itinerary, status: "DRAFT" }, tripDetails: r.data.tripDetails })
  }

  async function generate() {
    setBusy("generate"); setError(null)
    const tripDetails = tripDetailsFrom(answers)
    const keptOrder = !!current && keepsOrder(answers, current)
    // Keeping the order only re-times and re-prices the same plan, so it never counts as a new one
    const r = current && keptOrder
      ? await recalculateItineraryAction({
          tripDetails,
          arrangement: current.picks.map((p, i, all) => ({ spotId: p.spotId, dayNumber: p.dayNumber, order: all.slice(0, i).filter((q) => q.dayNumber === p.dayNumber).length + 1, selectedActivityIds: [] })),
          mealSelections: [], accommodationSelections: [],
        }).then((x) => (x.success ? { success: true as const, data: { itinerary: x.data, planToken: undefined } } : x))
      : await planFromSpotsAction({ spotIds: answers.spotIds, tripDetails, priority: answers.priority, editing: current ? planToken : null })
    setBusy(null)
    if (!r.success) {
      if (r.error === "SIGN_IN_REQUIRED") { onSignInRequired?.(); return }
      setError(r.error); return
    }
    onPlanned({ kind: "spots", answers, itinerary: { ...r.data.itinerary, status: "DRAFT" }, tripDetails, keptOrder, planToken: r.data.planToken })
  }

  const go = (s: PlannerScreen) => { setError(null); onScreenChange(s) }
  const flowStep = screen === "spots" ? 0 : screen === "trip" ? 1 : screen === "prefs" ? 2 : -1

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o) }}>
      <DialogContent aria-label="Plan My Itinerary" className={cn("gap-0 p-0 sm:p-0", "sm:max-w-4xl")}>
        {screen === "method" ? (
          // The approved Plan My Itinerary header (#217): map pin, divider, title, a soft green hill on the right
          <div className="relative overflow-hidden px-5 pt-6 pb-5 sm:px-8 sm:pt-8">
            <svg aria-hidden viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute right-0 top-10 h-24 w-[55%] sm:top-12">
              <path d="M0 120 C 90 110, 120 40, 220 40 S 330 80, 400 30 L400 120 Z" className="fill-emerald-100/80" />
              <path d="M60 120 C 150 115, 200 70, 280 70 S 360 90, 400 70 L400 120 Z" className="fill-emerald-200/60" />
            </svg>
            <div className="relative flex items-center gap-4">
              <MapPinned aria-hidden className="h-12 w-12 shrink-0 text-emerald-600 sm:h-14 sm:w-14" strokeWidth={1.6} />
              <span aria-hidden className="h-12 w-px bg-stone-200" />
              <div>
                <DialogTitle className="text-2xl font-extrabold tracking-tight text-emerald-950 sm:text-3xl">Plan My Itinerary</DialogTitle>
                <DialogDescription className="mt-1 text-sm text-stone-600 sm:text-base">How would you like to plan your Naawan trip?</DialogDescription>
              </div>
            </div>
          </div>
        ) : (
        <div className="border-b border-stone-100 px-5 pt-5 pb-4 sm:px-7">
          <DialogTitle className="text-xl font-bold text-stone-900">
            {screen === "themes" ? "Ready-Made Itinerary"
              : screen === "spots" ? "Choose My Tourist Spots"
              : screen === "trip" ? "Tell Us About Your Trip"
              : "Make Your Trip Your Way"}
          </DialogTitle>
          <DialogDescription className="mt-1 text-sm text-stone-500">
            {screen === "themes" ? "Pick a theme to see its complete prepared itinerary — no questions needed."
              : screen === "spots" ? "Pick the places you want to visit. We'll work out the best order."
              : screen === "trip" ? "A few quick details so we can plan your days."
              : "Choose what matters most — we'll arrange your route around it."}
          </DialogDescription>
          {flowStep >= 0 && (
            <ol aria-label="Planner steps" className="mt-3 flex items-center gap-2 text-xs font-semibold">
              {["Tourist Spots", "Trip Details", "Preferences"].map((l, i) => (
                <li key={l} aria-current={i === flowStep ? "step" : undefined} className="flex items-center gap-2">
                  <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]",
                    i < flowStep ? "bg-emerald-600 text-white" : i === flowStep ? "bg-emerald-700 text-white ring-4 ring-emerald-100" : "bg-stone-200 text-stone-500")}>
                    {i < flowStep ? <Check className="h-3 w-3" /> : i + 1}
                  </span>
                  <span className={i === flowStep ? "text-emerald-800" : "text-stone-500"}>{l}</span>
                  {i < 2 && <span className="h-px w-4 bg-stone-300 sm:w-8" />}
                </li>
              ))}
            </ol>
          )}
        </div>
        )}

        <div className="px-5 py-5 sm:px-7">
          {screen === "method" && <MethodScreen onPick={(m) => go(m === "ready" ? "themes" : "spots")} />}
          {screen !== "method" && !options && (
            loadError
              ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>
              : <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-label="Loading" /></div>
          )}
          {screen === "themes" && options && <ThemesScreen themes={options.themes} busy={busy} onPick={previewTheme} />}
          {screen === "spots" && options && <SpotsScreen spots={options.spots} selected={answers.spotIds} onChange={(spotIds) => set({ spotIds })} />}
          {screen === "trip" && <TripPanel answers={answers} set={set} />}
          {screen === "prefs" && <PrefsPanel answers={answers} set={set} rideTypes={options?.rideTypes ?? null} />}
          {screen === "prefs" && current && (
            <p role="note" className="mt-4 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
              {keepsOrder(answers, current)
                ? "Your stop order stays as you arranged it. To let the system re-order it, use Optimize My Route on your itinerary."
                : "You changed your spots, days or priority, so the visiting order will be worked out again."}
            </p>
          )}
          {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        </div>

        {screen !== "method" && (
          <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-stone-100 bg-white/95 px-5 py-3 backdrop-blur sm:px-7">
            <Button type="button" variant="outline" className="rounded-xl" disabled={!!busy}
              onClick={() => go(screen === "themes" || screen === "spots" ? "method" : screen === "trip" ? "spots" : "trip")}>
              <ArrowLeft className="mr-1.5 h-4 w-4" />Back
            </Button>
            {screen === "spots" && (
              <>
                <p role="status" className="hidden text-sm font-semibold text-stone-700 sm:block">{answers.spotIds.length} selected</p>
                <Button type="button" disabled={answers.spotIds.length === 0} onClick={() => go("trip")} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                  Next<ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </>
            )}
            {screen === "trip" && (
              <Button type="button" onClick={() => go("prefs")} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                Next<ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
            {screen === "prefs" && (
              <Button type="button" disabled={!!busy || answers.spotIds.length === 0} onClick={generate} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                {busy === "generate" ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" />Generating…</> : <><Sparkles className="mr-1.5 h-4 w-4" />Generate My Itinerary</>}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ─── Screens ────────────────────────────────────────────────────────────────

function MethodScreen({ onPick }: { onPick: (m: "ready" | "spots") => void }) {
  const cards = [
    { m: "ready" as const, icon: Sparkles, title: "Ready-Made Itinerary", desc: "Choose a theme and get a complete prepared itinerary instantly.", points: ["No questions to answer", "Use it as-is or personalize it"] },
    { m: "spots" as const, icon: MapIcon, title: "Choose My Tourist Spots", desc: "Pick the places you want to visit — we'll plan the best route.", points: ["Two quick preference panels", "Save Money or Save Time"] },
  ]
  // Two even cards, each with its icon, a short description, two benefits and a Continue button (#217)
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
      {cards.map(({ m, icon: Icon, title, desc, points }) => (
        <article key={m} aria-label={title}
          className="flex flex-col rounded-3xl border border-emerald-100 bg-gradient-to-b from-emerald-50/40 to-white p-5 shadow-[0_8px_24px_rgba(4,120,87,0.08)] sm:p-6">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"><Icon className="h-7 w-7" strokeWidth={1.8} /></span>
          <h3 className="mt-4 text-xl font-extrabold text-emerald-950 sm:text-2xl">{title}</h3>
          <p className="mt-1.5 text-stone-600">{desc}</p>
          <ul className="mt-4 mb-6 space-y-2">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2.5 text-stone-800">
                <CheckCircle2 aria-hidden className="h-5 w-5 shrink-0 fill-emerald-600 text-white" />{p}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => onPick(m)}
            className="mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0f5e2f] text-base font-bold text-white shadow-md transition hover:bg-[#0b4a25] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2">
            Continue<ArrowRight className="h-5 w-5" />
          </button>
        </article>
      ))}
    </div>
  )
}

function ThemesScreen({ themes, busy, onPick }: { themes: PlannerTheme[]; busy: string | null; onPick: (t: ThemeValue) => void }) {
  if (!themes.length) return <p className="py-10 text-center text-sm text-stone-500">No themes are available right now. Try Choose My Tourist Spots instead.</p>
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {themes.map((t) => (
        <button key={t.value} type="button" disabled={!!busy || t.destinationCount === 0} onClick={() => onPick(t.value)} aria-label={`${t.label} — view itinerary`}
          className="group flex flex-col justify-start overflow-hidden rounded-2xl border-2 border-stone-200 bg-white text-left transition hover:border-emerald-500 hover:shadow-lg disabled:opacity-70">
          <div className="relative h-32 w-full shrink-0 bg-stone-100">
            {t.image && <Image src={t.image} alt="" fill sizes="(max-width: 640px) 100vw, 420px" className="object-cover transition group-hover:scale-105" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <span className="absolute bottom-2 left-3 text-lg font-bold text-white">{t.label}</span>
            {busy === t.value && <span className="absolute inset-0 flex items-center justify-center bg-black/40"><Loader2 className="h-7 w-7 animate-spin text-white" /></span>}
          </div>
          <div className="p-4">
            <p className="text-sm text-stone-600">{t.desc}</p>
            <p className="mt-2 flex items-center justify-between text-xs font-semibold">
              <span className="text-stone-500">{t.destinationCount} destination{t.destinationCount !== 1 ? "s" : ""}</span>
              {t.destinationCount === 0
                ? <span className="text-amber-700">No destinations yet</span>
                : <span className="text-emerald-700">{busy === t.value ? "Preparing…" : "View Itinerary →"}</span>}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}

function SpotsScreen({ spots, selected, onChange }: { spots: PlannerSpot[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("All")
  const cats = useMemo(() => ["All", ...[...new Set(spots.map((s) => s.category?.name).filter((c): c is string => !!c))].sort()], [spots])
  const shown = spots.filter((s) => (cat === "All" || s.category?.name === cat) && (!q.trim() || `${s.name} ${s.barangay ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())))
  const byId = new Map(spots.map((s) => [s.id, s]))
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tourist spots" aria-label="Search tourist spots" className="rounded-xl pl-9" />
        </div>
      </div>
      <nav aria-label="Categories" className="flex gap-2 overflow-x-auto pb-1">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors",
              cat === c ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-emerald-50")}>{c}</button>
        ))}
      </nav>

      {selected.length > 0 && (
        <div aria-label="Selected tourist spots" className="flex flex-wrap gap-2 rounded-xl bg-emerald-50 p-3">
          {selected.map((id) => byId.get(id)).filter(Boolean).map((s) => (
            <span key={s!.id} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm">
              {s!.name}
              <button type="button" onClick={() => toggle(s!.id)} aria-label={`Remove ${s!.name}`} className="rounded-full p-0.5 hover:bg-emerald-100"><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}

      <div className="grid max-h-[46vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((s) => {
          const on = selected.includes(s.id)
          const fee = s.adultFee ?? s.entryFee
          return (
            <button key={s.id} type="button" aria-pressed={on} aria-label={s.name} onClick={() => toggle(s.id)}
              className={cn("flex gap-3 rounded-xl border-2 bg-white p-2 text-left transition", on ? "border-emerald-600 bg-emerald-50/60" : "border-stone-200 hover:border-emerald-300")}>
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                {s.coverImage && <Image src={s.coverImage} alt="" fill sizes="64px" className="object-cover" />}
                {on && <span className="absolute inset-0 flex items-center justify-center bg-emerald-700/60"><Check className="h-6 w-6 text-white" /></span>}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-stone-900">{s.name}</span>
                <span className="block truncate text-xs text-stone-500">{[s.category?.name, s.barangay].filter(Boolean).join(" · ")}</span>
                <span className="block text-xs text-stone-600">{fee ? formatCurrency(fee) : "Free Entrance"}</span>
              </span>
            </button>
          )
        })}
        {shown.length === 0 && <p className="col-span-full py-8 text-center text-sm text-stone-500">No tourist spots match your search.</p>}
      </div>
    </div>
  )
}

// ─── Panel 1 — Tell Us About Your Trip ──────────────────────────────────────

function Group({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-bold text-stone-900">{title}</legend>
      {hint && <p className="-mt-1 text-xs text-stone-500">{hint}</p>}
      {children}
    </fieldset>
  )
}

function Choice({ on, onClick, children, label, className }: { on: boolean; onClick: () => void; children: React.ReactNode; label?: string; className?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      className={cn("rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition", on ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-stone-200 bg-white text-stone-700 hover:border-emerald-300", className)}>
      {children}
    </button>
  )
}

function Counter({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3 py-2">
      <span className="text-sm font-medium text-stone-800">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 disabled:opacity-40"><Minus className="h-4 w-4" /></button>
        <span aria-label={`${label} count`} className="w-6 text-center font-bold tabular-nums">{value}</span>
        <button type="button" aria-label={`More ${label}`} disabled={value >= 200} onClick={() => onChange(value + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 disabled:opacity-40"><Plus className="h-4 w-4" /></button>
      </span>
    </div>
  )
}

function TripPanel({ answers: a, set }: { answers: PlannerAnswers; set: (p: Partial<PlannerAnswers>) => void }) {
  const [breakdown, setBreakdown] = useState(a.children + a.seniors > 0)
  const [mapOpen, setMapOpen] = useState(false)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState<string | null>(null)
  const total = a.adults + a.children + a.seniors

  function useGps() {
    setLocError(null)
    if (!navigator.geolocation) { setLocError("Your browser can't share your location. Choose a starting point instead."); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        if (!isWithinNaawan(coords.latitude, coords.longitude)) { setLocError(NAAWAN_BOUNDARY_ERROR); return }
        set({ start: { choice: "gps", label: "My Current Location", lat: coords.latitude, lng: coords.longitude } })
      },
      () => { setLocating(false); setLocError("We couldn't get your location. Allow location access or choose a starting point.") },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-6">
        <Group title="How many days?">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map((d) => (
              <Choice key={d} on={a.days === d} label={`${d} day${d > 1 ? "s" : ""}`}
                onClick={() => set({ days: d, overnight: d === 1 ? false : a.overnight })}>{d}</Choice>
            ))}
          </div>
          <p className="text-xs text-stone-500">{a.days} day{a.days > 1 ? "s" : ""}</p>
        </Group>

        {a.days > 1 ? (
          <Group title="Will you stay overnight?" hint="Yes adds a place to stay; No plans a return trip each day.">
            <div className="grid grid-cols-2 gap-2">
              <Choice on={a.overnight} label="Stay overnight: Yes" onClick={() => set({ overnight: true })}>Yes</Choice>
              <Choice on={!a.overnight} label="Stay overnight: No" onClick={() => set({ overnight: false })}>No</Choice>
            </div>
          </Group>
        ) : (
          <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">Day trip — no overnight stay.</p>
        )}

        <Group title="How many travelers?">
          {breakdown ? (
            <div className="space-y-2">
              <Counter label="Adults" value={a.adults} min={1} onChange={(adults) => set({ adults })} />
              <Counter label="Children" value={a.children} min={0} onChange={(children) => set({ children })} />
              <Counter label="Seniors/PWD" value={a.seniors} min={0} onChange={(seniors) => set({ seniors })} />
            </div>
          ) : (
            <Counter label="Travelers" value={total} min={1} onChange={(n) => set({ adults: Math.max(1, a.adults + (n - total)) })} />
          )}
          <button type="button" aria-expanded={breakdown} onClick={() => setBreakdown(!breakdown)} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
            <ChevronDown className={cn("h-3.5 w-3.5 transition", breakdown && "rotate-180")} />
            {breakdown ? "Hide breakdown" : "Traveling with children or seniors/PWD? (for exact entrance fees)"}
          </button>
        </Group>
      </div>

      <Group title="Where will you start?">
        <div className="grid gap-2">
          {[
            { c: "bus-terminal" as const, icon: Bus, label: TERMINAL.label, pick: () => set({ start: { choice: "bus-terminal", label: TERMINAL.label, lat: TERMINAL.lat, lng: TERMINAL.lng } }) },
            { c: "municipal-hall" as const, icon: Landmark, label: HALL.label, pick: () => set({ start: { choice: "municipal-hall", label: HALL.label, lat: HALL.lat, lng: HALL.lng } }) },
            { c: "map" as const, icon: MapPin, label: "Another location within Naawan", pick: () => { setLocError(null); setMapOpen(true) } },
            { c: "gps" as const, icon: Crosshair, label: "Use My Current Location", pick: useGps },
          ].map(({ c, icon: Icon, label, pick }) => (
            <Choice key={c} on={a.start.choice === c} onClick={pick} className="flex items-center gap-3 text-left">
              <Icon className="h-5 w-5 shrink-0 text-emerald-700" />
              <span className="min-w-0">
                <span className="block">{label}</span>
                {a.start.choice === c && (c === "map" || c === "gps") && <span className="block truncate text-xs font-normal text-stone-500">{a.start.label}</span>}
              </span>
              {c === "gps" && locating && <Loader2 className="ml-auto h-4 w-4 animate-spin" />}
            </Choice>
          ))}
        </div>
        {locError && <p role="alert" className="text-xs font-medium text-red-600">{locError}</p>}
        <LocationPickerModal open={mapOpen} onClose={() => setMapOpen(false)}
          initialLat={a.start.lat} initialLng={a.start.lng}
          onConfirm={(label, lat, lng) => {
            if (!isWithinNaawan(lat, lng)) { setLocError(NAAWAN_BOUNDARY_ERROR); return }
            setLocError(null)
            set({ start: { choice: "map", label: label.slice(0, 120), lat, lng } })
          }} />
      </Group>
    </div>
  )
}

// ─── Panel 2 — Make Your Trip Your Way ──────────────────────────────────────

function PrefsPanel({ answers: a, set, rideTypes }: { answers: PlannerAnswers; set: (p: Partial<PlannerAnswers>) => void; rideTypes: LocalType[] | null }) {
  // Only the ride types with an active fare route in Admin → Transportation Fare Routes (#215)
  const localTypes: { v: LocalType | null; l: string }[] = [{ v: null, l: "Any" }, ...(rideTypes ?? []).map((v) => ({ v, l: TRANSPORT_TYPE_LABELS[v] }))]
  const [more, setMore] = useState(!!a.budget)
  return (
    <div className="space-y-6">
      <Group title="What's your travel priority?">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { v: "SAVE_MONEY" as const, icon: PiggyBank, t: "Save Money", d: "Lower transport fares first, while keeping the schedule doable." },
            { v: "SAVE_TIME" as const, icon: Clock, t: "Save Time", d: "Shorter travel and less backtracking between stops." },
          ].map(({ v, icon: Icon, t, d }) => (
            <button key={v} type="button" aria-pressed={a.priority === v} aria-label={t} onClick={() => set({ priority: v })}
              className={cn("flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition", a.priority === v ? "border-emerald-600 bg-emerald-50" : "border-stone-200 bg-white hover:border-emerald-300")}>
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", a.priority === v ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-600")}><Icon className="h-5 w-5" /></span>
              <span><span className="block font-bold text-stone-900">{t}</span><span className="block text-sm text-stone-600">{d}</span></span>
            </button>
          ))}
        </div>
      </Group>

      <Group title="Preferred transportation">
        <div className="grid grid-cols-3 gap-2">
          <Choice on={a.transport === "LOCAL"} onClick={() => set({ transport: "LOCAL" })} className="flex flex-col items-center gap-1"><Bus className="h-5 w-5" />Local Transportation</Choice>
          <Choice on={a.transport === "OWN"} onClick={() => set({ transport: "OWN" })} className="flex flex-col items-center gap-1"><Car className="h-5 w-5" />Own Vehicle</Choice>
          <Choice on={a.transport === "WALKING"} onClick={() => set({ transport: "WALKING" })} className="flex flex-col items-center gap-1"><Footprints className="h-5 w-5" />Walking</Choice>
        </div>
        {a.transport === "LOCAL" && (
          <div role="group" aria-label="Type of local transportation" className="flex flex-wrap gap-2">
            {localTypes.map(({ v, l }) => (
              <button key={l} type="button" aria-pressed={a.localType === v} onClick={() => set({ localType: v })}
                className={cn("rounded-full border px-3 py-1 text-xs font-semibold", a.localType === v ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 text-stone-700 hover:bg-emerald-50")}>{l}</button>
            ))}
          </div>
        )}
        {a.transport === "WALKING" && <p className="text-xs text-stone-500">Best for spots close together — far rides still show their local transport option.</p>}
      </Group>

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4">
        <span className="flex items-start gap-3">
          <UtensilsCrossed className="mt-0.5 h-5 w-5 text-emerald-700" />
          <span>
            <label htmlFor="planner-meals" className="block text-sm font-bold text-stone-900">Include Nearby Meal Recommendations</label>
            <span className="block text-xs text-stone-500">Suggestions only — meal prices aren&apos;t added to your trip cost.</span>
          </span>
        </span>
        <Switch id="planner-meals" checked={a.meals} onCheckedChange={(meals) => set({ meals })} />
      </div>

      <div className="rounded-2xl border border-stone-200">
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center justify-between px-4 py-3 text-sm font-bold text-stone-900">
          <span className="flex items-center gap-2"><Wand2 className="h-4 w-4 text-emerald-700" />More Preferences <span className="font-normal text-stone-500">(optional)</span></span>
          <ChevronDown className={cn("h-4 w-4 transition", more && "rotate-180")} />
        </button>
        {more && (
          <div className="grid gap-4 border-t border-stone-100 p-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-semibold text-stone-800">Total trip budget (₱)</span>
              <Input type="number" inputMode="numeric" min={0} value={a.budget} placeholder="No budget" onChange={(e) => set({ budget: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })} className="rounded-xl" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold text-stone-800">Travel date</span>
              <Input type="date" value={a.startDate} min={todayLocal()} onChange={(e) => e.target.value && set({ startDate: e.target.value })} className="rounded-xl" />
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
