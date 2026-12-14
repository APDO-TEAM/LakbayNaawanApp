"use client"

import { useEffect, useRef, useState } from "react"
import Image from "@/components/shared/safe-image"
import { useRouter } from "next/navigation"
import {
  ArrowLeft, ArrowRight, Check, Loader2, Sparkles, Map as MapIcon, MapPinned, CheckCircle2, Users,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import type { ThemeValue } from "@/lib/constants/itinerary-themes"
import type { GenerateItineraryInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import type { PlannerSpot, PlannerStay, PlannerTheme } from "@/lib/services/planner-options.service"
import type { Priority } from "@/lib/services/route-optimizer"
import type { TransportType } from "@prisma/client"
import { autoScheduleAction, getPlannerOptionsAction, planFromSpotsAction, previewThemeAction, recalculateItineraryAction } from "@/app/(public)/itinerary/actions"
import { earliestStartDate, manilaParts } from "@/lib/utils/manila-time"
import { DAY_MIN, DaySpots, PERSONALIZE_STEPS, RouteOrderPicker, Step1Banner, Step2Trip, Step3Banner, Step3Prefs, StepFooter, StepShell } from "./planner-steps"

/** #317: Trip Details first, then the Tourist Spots of each day, then Preferences */
const TRIP_STEPS = ["Trip Details", "Tourist Spots", "Preferences"] as const

// The unified Plan My Itinerary pop-up (#162): one entry, two ways to plan —
//   Ready-Made Itinerary: pick an Admin theme → its prepared plan right away, no questions.
//   Choose My Tourist Spots: pick places → Panel 1 "Tell Us About Your Trip" → Panel 2
//   "Make Your Trip Your Way" → the system works out the visiting order.

export type PlannerScreen = "method" | "themes" | "readyTrip" | "readyOrder" | "spots" | "trip" | "schedule" | "prefs"
type TransportChoice = "LOCAL" | "OWN" | "WALKING"
/** A public ride type registered in Admin → Transportation Fare Routes (#215) */
type LocalType = Exclude<TransportType, "WALKING">
type StartChoice = "bus-terminal" | "municipal-hall" | "map" | "gps"

export interface PlannerAnswers {
  /** Every chosen spot (all days), in day order */
  spotIds: string[]
  /** #317: the spots chosen for each day — Day 1 first */
  dayPicks: string[][]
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
  /** Optimize My Route (#216): on = the system orders the spots; off = the order they were picked in */
  optimize: boolean
  /** Schedule & Visit Time (#216); null until set */
  schedule: ScheduleStop[] | null
  /** The tourist changed a time, a visit length or a day */
  scheduleEdited: boolean
  /** The stay picked for overnight trips; stayAuto = include one, the system picks */
  stayId: string | null
  stayAuto: boolean
  /** The tourist picked Save Money / Save Time themselves (a ready-made plan then gets re-ordered for it) */
  priorityChosen?: boolean
}

export interface ScheduleStop { spotId: string; dayNumber: number; order: number; arrivalTime: string; durationMinutes: number; edited?: boolean }

export type PlannerResult =
  | { kind: "ready-made"; theme: ThemeValue; itinerary: GeneratedItinerary; tripDetails: GenerateItineraryInput; priority?: Priority }
  | { kind: "spots"; answers: PlannerAnswers; itinerary: GeneratedItinerary; tripDetails: GenerateItineraryInput; keptOrder?: boolean }

const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!
const HALL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "municipal-hall")!

/** #407: today while there's still time for a trip (Philippine time), otherwise tomorrow */
export const firstPickableDate = () => earliestStartDate(manilaParts(new Date()))
const todayLocal = firstPickableDate

/** #317: the chosen spots per day, resized to the number of days (picks of removed days are dropped) */
export function resizePicks(picks: string[][], days: number): string[][] {
  return Array.from({ length: days }, (_, i) => picks[i] ?? [])
}

export function defaultAnswers(over: Partial<PlannerAnswers> = {}): PlannerAnswers {
  const spotIds = over.spotIds ?? []
  const days = over.days ?? 1
  // A plan's schedule gives each spot its day; otherwise the spots start on Day 1
  const dayPicks = over.dayPicks ?? (over.schedule?.length
    ? resizePicks(Array.from({ length: days }, (_, d) => over.schedule!.filter((x) => x.dayNumber === d + 1).sort((x, y) => x.order - y.order).map((x) => x.spotId)), days)
    : resizePicks([spotIds], days))
  return {
    dayPicks, spotIds: [], theme: "COMPLETE_CIRCUIT", days: 1, overnight: false, adults: 1, children: 0, seniors: 0,
    start: { choice: "bus-terminal", label: TERMINAL.label, lat: TERMINAL.lat, lng: TERMINAL.lng },
    priority: "NEARBY_FIRST", transport: "LOCAL", localType: null, meals: false, budget: "", startDate: todayLocal(),
    optimize: true, schedule: null, scheduleEdited: false, stayId: null, stayAuto: true,
    ...over,
    // kept in step with the days' picks
    ...(over.dayPicks || over.schedule?.length ? { spotIds: dayPicks.flat() } : {}),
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
    // A plan made for an earlier day, or for today when there's no time left, moves to the first date that can be picked (#407)
    meals: !!t.includeMeals, budget: t.budget > 0 ? String(t.budget) : "", startDate: t.startDate < firstPickableDate() ? firstPickableDate() : t.startDate,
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
    includeAccommodation: a.overnight && a.days > 1 && (!!a.stayId || a.stayAuto),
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
  onAnswersChange: (a: PlannerAnswers | ((prev: PlannerAnswers) => PlannerAnswers)) => void
  onPlanned: (r: PlannerResult) => void
  /** Customize My Trip (#162): the plan being edited. Its stop order is kept unless the spots, days or priority change. */
  current?: { picks: { spotId: string; dayNumber: number }[]; days: number; priority: Priority | null } | null
  /** The guest's plan on screen (#162): generating from it edits that plan */
  /** Personalize This Trip: the Ready-Made theme being personalized (#216); none for Choose My Tourist Spots */
  personalizeTheme?: { value: string; label: string } | null
}

/** Whether a customization keeps the tourist's own stop order (no re-optimizing). */
export function keepsOrder(a: PlannerAnswers, current: UnifiedPlannerProps["current"]) {
  if (!current) return false
  const ids = new Set(current.picks.map((p) => p.spotId))
  // A plan without a priority (a ready-made one) keeps its order only while no priority is chosen for it
  return a.days === current.days && a.priority === (current.priority ?? a.priority) && (current.priority != null || !a.priorityChosen)
    && a.spotIds.length === ids.size && a.spotIds.every((id) => ids.has(id))
}

export function UnifiedPlanner({ open, onOpenChange, screen, onScreenChange, answers, onAnswersChange, onPlanned, current, personalizeTheme = null }: UnifiedPlannerProps) {
  const [options, setOptions] = useState<{ themes: PlannerTheme[]; spots: PlannerSpot[]; rideTypes: LocalType[]; stays: PlannerStay[] } | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const [scheduleNotes, setScheduleNotes] = useState<string[]>([])
  const [confirmFinalize, setConfirmFinalize] = useState(false)
  const [confirmReschedule, setConfirmReschedule] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null) // theme value or "generate"
  const [error, setError] = useState<string | null>(null)
  // Always from the latest answers: a slow schedule request must not undo what the tourist changed meanwhile
  const set = (patch: Partial<PlannerAnswers>) => onAnswersChange((prev) => ({ ...prev, ...patch }))
  const latest = useRef(answers)
  useEffect(() => { latest.current = answers }, [answers])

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

  // Ready-Made Itinerary (#243): theme → Trip Details → Generate Itinerary, with the visitor's trip details
  async function previewTheme(theme: ThemeValue) {
    setBusy("generate"); setError(null)
    const t = tripDetailsFrom({ ...answers, theme })
    const r = await previewThemeAction({ theme, tripDetails: { startDate: t.startDate, numberOfDays: t.numberOfDays, adultCount: t.adultCount, childCount: t.childCount, seniorCount: t.seniorCount, startingLocation: t.startingLocation, startingLat: t.startingLat, startingLng: t.startingLng, includeAccommodation: t.includeAccommodation }, priority: answers.priority })
    setBusy(null)
    if (!r.success) { setError(r.error); return }
    onPlanned({ kind: "ready-made", theme, itinerary: { ...r.data.itinerary, status: "DRAFT" }, tripDetails: r.data.tripDetails, priority: answers.priority })
  }

  async function generate() {
    setBusy("generate"); setError(null)
    const tripDetails = tripDetailsFrom(answers)
    const keptOrder = !!current && !answers.scheduleEdited && keepsOrder(answers, current)
    // The tourist's own schedule is used as it is when they changed it, or kept their own order (#216)
    const schedule = answers.schedule && answers.scheduleEdited
      ? answers.schedule.map((s) => ({ spotId: s.spotId, dayNumber: s.dayNumber, order: s.order, ...(s.edited ? { arrivalTime: s.arrivalTime, durationMinutes: s.durationMinutes } : {}) }))
      : undefined
    // Keeping the order only re-times and re-prices the same plan, so it never counts as a new one
    const r = current && keptOrder
      ? await recalculateItineraryAction({
          tripDetails,
          arrangement: current.picks.map((p, i, all) => ({ spotId: p.spotId, dayNumber: p.dayNumber, order: all.slice(0, i).filter((q) => q.dayNumber === p.dayNumber).length + 1, selectedActivityIds: [] })),
          mealSelections: [], accommodationSelections: [], replan: true,
        }).then((x) => (x.success ? { success: true as const, data: { itinerary: x.data } } : x))
      : await planFromSpotsAction({ spotIds: answers.spotIds, tripDetails, priority: answers.priority, schedule, dayPicks: answers.dayPicks, accommodationId: answers.overnight ? answers.stayId : null })
    setBusy(null)
    if (!r.success) { setError(r.error); return }
    onPlanned({ kind: "spots", answers, itinerary: { ...r.data.itinerary, status: "DRAFT" }, tripDetails, keptOrder })
  }

  // Auto Set Schedule (#216): the selected spots spread over the days, with times
  async function autoSchedule(force = false, over: Partial<PlannerAnswers> = {}) {
    const a = { ...latest.current, ...over }
    if (a.scheduleEdited && !force) { setConfirmReschedule(true); return }
    setScheduling(true); setError(null)
    const r = await autoScheduleAction({ spotIds: a.spotIds, tripDetails: tripDetailsFrom(a), priority: a.priority, optimize: a.optimize, dayPicks: a.dayPicks })
    setScheduling(false)
    if (!r.success) { setError(r.error); return }
    // Dropped if the tourist has since changed the spots, the days or the order setting
    const now = latest.current
    if (now.days !== a.days || now.optimize !== a.optimize || JSON.stringify(now.dayPicks) !== JSON.stringify(a.dayPicks)) return
    setScheduleNotes(r.data.notes)
    onAnswersChange((prev) => ({ ...prev, schedule: r.data.stops, scheduleEdited: false }))
  }

  // #317: the day being chosen in Step 2
  const [day, setDay] = useState(1)
  // Opening the planner starts the daily selection at Day 1 (adjusted while rendering, not in an effect)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) { setWasOpen(open); if (open) setDay(1) }
  const go = (s: PlannerScreen, toDay?: number) => {
    setError(null); onScreenChange(s)
    if (toDay) setDay(toDay)
    // Schedule & Visit Time (after every day is chosen): set one up from the days' spots
    if (s === "schedule" && !latest.current.schedule && latest.current.spotIds.length) void autoSchedule(true)
  }
  const setDayPicks = (picks: string[][]) => set({ dayPicks: picks, spotIds: picks.flat(), schedule: null, scheduleEdited: false })
  const dayReady = (answers.dayPicks[day - 1]?.length ?? 0) >= DAY_MIN
  // #317: Trip Details → Tourist Spots (each day, then Schedule & Visit Time) → Preferences.
  // Personalize This Trip keeps the trip details given earlier: Tourist Spots → Preferences (#243 §7)
  const flowStep = personalizeTheme
    ? (screen === "spots" || screen === "schedule" ? 0 : screen === "prefs" ? 1 : -1)
    : (screen === "trip" ? 0 : screen === "spots" || screen === "schedule" ? 1 : screen === "prefs" ? 2 : -1)
  const stepLabels = personalizeTheme ? PERSONALIZE_STEPS : undefined
  const total = personalizeTheme ? 2 : 3
  const isPrefs = screen === "prefs"

  const ctx = { theme: personalizeTheme }
  if (flowStep >= 0) {
    const step = flowStep as 0 | 1 | 2
    const errorBox = error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
    return (
      <>
      <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o) }}>
        <DialogContent aria-label={personalizeTheme ? "Personalize This Trip" : "Choose My Tourist Spots"} className="gap-0 overflow-hidden p-0 sm:max-w-6xl sm:p-0">
          <DialogTitle className="sr-only">{personalizeTheme ? "Personalize This Trip" : "Choose My Tourist Spots"}</DialogTitle>
          <DialogDescription className="sr-only">Step {step + 1} of {total}: {(stepLabels ?? TRIP_STEPS)[step]}</DialogDescription>
          {!options ? (
            loadError
              ? <p role="alert" className="m-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>
              : <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-label="Loading" /></div>
          ) : screen === "trip" ? (
            // Step 1 — Trip Details (#317): the number of days sets how many daily selections follow
            <StepShell step={0} ctx={ctx} steps={TRIP_STEPS} subtitle="Pick the places you want to visit and organize them by day."
              footer={<StepFooter step={0} total={total} back={{ label: "Back", onClick: () => go("method") }} next={{ label: "Next: Tourist Spots", onClick: () => go("spots", 1) }} />}>
              <Step2Trip mode="trip" spots={options.spots} answers={answers} set={set} onAutoSchedule={() => {}} scheduling={false} scheduleNotes={[]}
                onDaysChange={(days) => onAnswersChange((prev) => { const picks = resizePicks(prev.dayPicks, days); return { ...prev, dayPicks: picks, spotIds: picks.flat(), schedule: null, scheduleEdited: false } })} />{errorBox}
            </StepShell>
          ) : screen === "spots" ? (
            // Step 2 — Tourist Spots, one day at a time
            <StepShell fill step={personalizeTheme ? 0 : 1} ctx={ctx} steps={stepLabels ?? TRIP_STEPS}
              subtitle={personalizeTheme ? "Choose the destinations for each day within your selected theme." : "Pick the places you want to visit and organize them by day."}
              banner={<Step1Banner ctx={ctx} />}
              footer={<StepFooter step={personalizeTheme ? 0 : 1} total={total}
                back={day > 1 ? { label: `Back: Day ${day - 1}`, onClick: () => setDay(day - 1) } : personalizeTheme ? { label: "Back", onClick: () => onOpenChange(false) } : { label: "Back: Trip Details", onClick: () => go("trip") }}
                next={day < answers.days ? { label: `Next: Day ${day + 1}`, onClick: () => setDay(day + 1) } : { label: "Review Schedule", onClick: () => go("schedule") }}
                disabled={!dayReady} />}>
              <DaySpots ctx={ctx} spots={options.spots} answers={answers} day={day} onDay={setDay} setDayPicks={setDayPicks} />{errorBox}
            </StepShell>
          ) : screen === "schedule" ? (
            // Step 2 — Schedule & Visit Time, once every day is chosen
            <StepShell step={personalizeTheme ? 0 : 1} ctx={ctx} steps={stepLabels ?? TRIP_STEPS} subtitle="Review and adjust the schedule of each day."
              footer={<StepFooter step={personalizeTheme ? 0 : 1} total={total} back={{ label: `Back: Day ${answers.days}`, onClick: () => go("spots", answers.days) }}
                next={{ label: "Next: Preferences", onClick: () => go("prefs") }} disabled={!answers.schedule || scheduling} />}>
              <Step2Trip mode="schedule" spots={options.spots} answers={answers} set={set} onAutoSchedule={() => void autoSchedule()} scheduling={scheduling} scheduleNotes={scheduleNotes} onDaysChange={() => {}} />{errorBox}
            </StepShell>
          ) : (
            <StepShell step={step} ctx={ctx} steps={stepLabels ?? TRIP_STEPS} subtitle="Set your travel preferences to tailor your itinerary." banner={<Step3Banner ctx={ctx} answers={answers} />}
              footer={<StepFooter step={step} total={total} back={{ label: "Back: Schedule & Visit Time", onClick: () => go("schedule") }} next={{ label: "Finalize", icon: <Check className="h-5 w-5" />, onClick: () => setConfirmFinalize(true) }} busy={busy === "generate"} />}>
              <Step3Prefs answers={answers} set={set} rideTypes={options.rideTypes} stays={options.stays} showRouteOrder={!personalizeTheme} />
              {current && (
                <p role="note" className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
                  {!answers.scheduleEdited && keepsOrder(answers, current)
                    ? "Your stop order stays as it is."
                    : "You changed your spots, days, schedule or priority, so your plan will be updated with those changes."}
                </p>
              )}
              {errorBox}
            </StepShell>
          )}
        </DialogContent>
      </Dialog>
      {/* Finalize confirmation (#218) */}
      <Dialog open={confirmFinalize} onOpenChange={(o) => { if (!busy) setConfirmFinalize(o) }}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Finalize Your Itinerary?</DialogTitle>
          <DialogDescription>Are you sure you want to finalize your itinerary? Your selected destinations, trip details, and preferences will be applied to your travel plan.</DialogDescription>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmFinalize(false)} disabled={busy === "generate"} className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold">Cancel</button>
            <button type="button" disabled={busy === "generate"} onClick={async () => { await generate(); setConfirmFinalize(false) }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f5e2f] px-4 py-2 text-sm font-bold text-white">
              {busy === "generate" && <Loader2 className="h-4 w-4 animate-spin" />}Yes, Finalize
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Auto Set Schedule over the tourist's own times asks first (#216) */}
      <Dialog open={confirmReschedule} onOpenChange={setConfirmReschedule}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle>Replace your schedule?</DialogTitle>
          <DialogDescription>Auto Set Schedule will replace the times, visit lengths and days you set with an automatic schedule.</DialogDescription>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmReschedule(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold">Keep My Schedule</button>
            <button type="button" onClick={() => { setConfirmReschedule(false); void autoSchedule(true) }} className="rounded-xl bg-[#0f5e2f] px-4 py-2 text-sm font-bold text-white">Replace</button>
          </div>
        </DialogContent>
      </Dialog>
      </>
    )
  }

  return (
    <>
    {/* The navigation bar stays usable while the pop-up is open (#244 §4): no page-blocking layer —
        a dimmed backdrop below the bar, and choosing another page closes the pop-up */}
    {open && <div aria-hidden onClick={() => { if (!busy) onOpenChange(false) }} className="fixed inset-0 z-40 bg-black/50" />}
    <Dialog modal={false} open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o) }}>
      <DialogContent aria-label="Plan My Itinerary" className={cn("gap-0 p-0 sm:p-0", "sm:max-w-4xl lg:max-w-6xl")}>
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
              : screen === "readyTrip" ? "Trip Details"
              : screen === "readyOrder" ? "Route Order Preference"
              : screen === "spots" ? "Choose My Tourist Spots"
              : screen === "trip" ? "Tell Us About Your Trip"
              : "Make Your Trip Your Way"}
          </DialogTitle>
          <DialogDescription className="mt-1 text-sm text-stone-500">
            {screen === "themes" ? "Choose a travel theme to start planning your Naawan trip."
              : screen === "readyTrip" ? `${options?.themes.find((t) => t.value === answers.theme)?.label ?? "Your theme"} — set your trip details, then proceed to route order preference.`
              : screen === "readyOrder" ? "Choose how your destinations should be arranged."
              : screen === "spots" ? "Pick the places you want to visit. We'll work out the best order."
              : screen === "trip" ? "A few quick details so we can plan your days."
              : "Choose what matters most — we'll arrange your route around it."}
          </DialogDescription>
          {flowStep >= 0 && (
            <ol aria-label="Planner steps" className="mt-3 flex items-center gap-2 text-xs font-semibold">
              {TRIP_STEPS.map((l, i) => (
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
          {screen === "method" && <MethodScreen onPick={(m) => go(m === "ready" ? "themes" : "trip")} />}
          {screen !== "method" && !options && (
            loadError
              ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p>
              : <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-label="Loading" /></div>
          )}
          {screen === "themes" && options && <ThemesScreen themes={options.themes} selected={answers.theme} onPick={(theme) => { set({ theme }); go("readyTrip") }} />}
          {screen === "readyTrip" && options && (
            <Step2Trip tripOnly spots={options.spots} answers={answers} set={set} onAutoSchedule={() => {}} scheduling={false} scheduleNotes={[]} onDaysChange={() => {}} />
          )}
          {screen === "readyOrder" && <RouteOrderPicker value={answers.priority} onChange={(priority) => set({ priority, priorityChosen: true })} />}
          {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        </div>

        {screen !== "method" && (
          <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-stone-100 bg-white/95 px-5 py-3 backdrop-blur sm:px-7">
            <Button type="button" variant="outline" className="rounded-xl" disabled={!!busy}
              onClick={() => go(screen === "themes" || screen === "spots" ? "method" : screen === "readyTrip" ? "themes" : screen === "readyOrder" ? "readyTrip" : screen === "trip" ? "spots" : "trip")}>
              <ArrowLeft className="mr-1.5 h-4 w-4" />Back
            </Button>
            {screen === "readyTrip" && (
              <Button type="button" onClick={() => go("readyOrder")} className="rounded-xl bg-[#0f5e2f] px-5 text-white hover:bg-[#0b4a25]">
                Next<ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            )}
            {/* Ready-Made (#265): Theme → Trip Details → Route Order Preference → Generate My Itinerary */}
            {screen === "readyOrder" && (
              <Button type="button" disabled={!!busy} onClick={() => void previewTheme(answers.theme)} className="rounded-xl bg-[#0f5e2f] px-5 text-white hover:bg-[#0b4a25]">
                {busy === "generate" ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" />Generating…</> : <>Generate My Itinerary<ArrowRight className="ml-1.5 h-4 w-4" /></>}
              </Button>
            )}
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
    </>
  )
}

// ─── Screens ────────────────────────────────────────────────────────────────

function MethodScreen({ onPick }: { onPick: (m: "ready" | "spots") => void }) {
  const router = useRouter()
  const cards = [
    { m: "ready" as const, icon: Sparkles, title: "Ready-Made Itinerary", desc: "Get a prepared itinerary based on your travel preferences.", points: ["Choose your travel theme", "Set your trip details"] },
    { m: "spots" as const, icon: MapIcon, title: "Choose My Tourist Spots", desc: "Pick the places you want to visit — we'll plan the best route.", points: ["Two quick preference panels", "Nearby First or Farthest First"] },
    // Itineraries other visitors made and shared (#242)
    { m: "explore" as const, icon: Users, title: "Explore Other Itineraries", desc: "Discover itineraries created and shared by other travelers. Use one for your own trip.", points: ["View shared travel plans", "Use or modify an itinerary"] },
  ]
  // Three even cards, each with its icon, a short description, two benefits and a Continue button (#217, #242)
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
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
          <button type="button" onClick={() => (m === "explore" ? router.push("/itinerary/explore") : onPick(m))}
            className="mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0f5e2f] text-base font-bold text-white shadow-md transition hover:bg-[#0b4a25] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2">
            Continue<ArrowRight className="h-5 w-5" />
          </button>
        </article>
      ))}
    </div>
  )
}

function ThemesScreen({ themes, selected, onPick }: { themes: PlannerTheme[]; selected: ThemeValue; onPick: (t: ThemeValue) => void }) {
  if (!themes.length) return <p className="py-10 text-center text-sm text-stone-500">No themes are available right now. Try Choose My Tourist Spots instead.</p>
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {themes.map((t) => (
        <button key={t.value} type="button" disabled={t.destinationCount === 0} onClick={() => onPick(t.value)} aria-label={`${t.label} — select theme`} aria-pressed={selected === t.value}
          className={cn("group flex flex-col justify-start overflow-hidden rounded-2xl border-2 bg-white text-left transition hover:border-emerald-500 hover:shadow-lg disabled:opacity-70", selected === t.value ? "border-emerald-600" : "border-stone-200")}>
          <div className="relative h-32 w-full shrink-0 bg-stone-100">
            {t.image && <Image src={t.image} alt="" fill sizes="(max-width: 640px) 100vw, 420px" className="object-cover transition group-hover:scale-105" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <span className="absolute bottom-2 left-3 text-lg font-bold text-white">{t.label}</span>
          </div>
          <div className="p-4">
            <p className="text-sm text-stone-600">{t.desc}</p>
            <p className="mt-2 flex items-center justify-between text-xs font-semibold">
              <span className="text-stone-500">{t.destinationCount} destination{t.destinationCount !== 1 ? "s" : ""}</span>
              {t.destinationCount === 0
                ? <span className="text-amber-700">No destinations yet</span>
                : <span className="text-emerald-700">Select Theme →</span>}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}
