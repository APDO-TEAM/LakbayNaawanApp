"use client"

import { useEffect, useState, useTransition } from "react"
import Image from "next/image"
import { Loader2, Sparkles, CheckCircle2, Map as MapIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripDetailsForm } from "@/components/features/itinerary/trip-details-form"
import { ThemeSelector, THEMES, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView, type SavedPlanDraft } from "@/components/features/itinerary/generated-itinerary"
import { PlanChoice, type PlanMode } from "@/components/features/itinerary/plan-choice"
import { CustomSpotPicker, type PlanPick, type PlanSpot } from "@/components/features/itinerary/custom-spot-picker"
import { CustomDayPlanner } from "@/components/features/itinerary/custom-day-planner"
import { generateItineraryAction, recalculateItineraryAction, getCustomPlanSpotsAction } from "./actions"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary, ItineraryStatus } from "@/lib/services/itinerary.service"
import { cn } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatCurrency } from "@/lib/utils/format"

type Step = "choose" | "details" | "theme" | "spots" | "arrange" | "result"

const AUTO_STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Trip Details" },
  { key: "theme", label: "Choose Theme" },
  { key: "result", label: "Review" },
]
// Create Your Own (Revision Report v3 §4.2): steps 4–7 (dining & stay, activities,
// route & budget, confirm & finalize) happen on the draft, like the automated flow.
const CUSTOM_STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Trip Details" },
  { key: "spots", label: "Tourist Spots" },
  { key: "arrange", label: "Arrange Days" },
  { key: "result", label: "Dining, Stay & Review" },
]
// Create Your Own has no theme; the draft shows this label instead.
const CUSTOM_THEME = "COMPLETE_CIRCUIT" as const
const CUSTOM_PLAN_LABEL = { label: "Create Your Own Itinerary", desc: "Destinations and schedule you chose — routes, fares and costs worked out for you." }
const DRAFT_KEY = "naawan-itinerary-draft"

type StoredDraft = SavedPlanDraft & { mode: PlanMode; theme: ThemeValue; tripDetails: TripDetailsInput; savedAt: string }

function readDraft(): StoredDraft | null {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as StoredDraft | null } catch { return null }
}

interface ItineraryBuilderProps {
  /** Full-bleed photo behind the "How would you like to plan…" entry (Revision Report v4 §3). */
  entryBackground?: string
}

export function ItineraryBuilder({ entryBackground }: ItineraryBuilderProps) {
  const [step, setStep] = useState<Step>("choose")
  const [mode, setMode] = useState<PlanMode>("auto")
  const [planSpots, setPlanSpots] = useState<PlanSpot[] | null>(null)
  const [hub, setHub] = useState<{ lat: number; lng: number } | null>(null)
  const [picks, setPicks] = useState<PlanPick[]>([])
  const [focusDay, setFocusDay] = useState<number | null>(null)
  const [storedDraft, setStoredDraft] = useState<StoredDraft | null>(null)
  const [draftNotice, setDraftNotice] = useState<string | null>(null)
  const [tripDetails, setTripDetails] = useState<TripDetailsInput | null>(null)
  const [theme, setTheme] = useState<ThemeValue>("COMPLETE_CIRCUIT")
  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingTheme, setPendingTheme] = useState<ThemeValue | null>(null)
  // A freshly generated plan is always a draft the tourist reviews and edits;
  // the result view flips this to FINAL when they finalize it.
  const [itineraryStatus, setItineraryStatus] = useState<ItineraryStatus>("DRAFT")

  useEffect(() => {
    // The saved draft lives in this browser only (Save as Draft)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStoredDraft(readDraft())
  }, [])

  function top() { window.scrollTo({ top: 0, behavior: "smooth" }) }

  function handleChoose(m: PlanMode) {
    setMode(m)
    setStep("details")
    top()
  }

  function handleDetailsNext(data: TripDetailsInput) {
    setTripDetails(data)
    if (mode === "auto") { setStep("theme"); return }
    // Empty Day 1…N are prepared from the number of days; picks beyond it move to the last day
    setPicks((prev) => prev.map((p) => ({ ...p, dayNumber: Math.min(p.dayNumber, data.numberOfDays) })))
    if (!planSpots) {
      getCustomPlanSpotsAction().then((res) => {
        if (res.success) { setPlanSpots(res.data.spots); setHub(res.data.hub) }
      })
    }
    setStep("spots")
    top()
  }

  // Create Your Own → the same draft as the automated flow, built from the tourist's own picks
  function buildCustom(draft?: Pick<SavedPlanDraft, "mealSelections" | "accommodationSelections">, details = tripDetails) {
    if (!details) return
    setError(null)
    const order = new Map<number, number>()
    const arrangement = picks.map((p) => {
      const n = (order.get(p.dayNumber) ?? 0) + 1
      order.set(p.dayNumber, n)
      return { spotId: p.spotId, dayNumber: p.dayNumber, order: n, selectedActivityIds: [] }
    })
    startTransition(async () => {
      const result = await recalculateItineraryAction({
        tripDetails: { ...details, theme: CUSTOM_THEME },
        arrangement,
        mealSelections: draft?.mealSelections ?? [],
        accommodationSelections: draft?.accommodationSelections ?? [],
      })
      if (!result.success) { setError(result.error); return }
      setItinerary({ ...result.data, status: "DRAFT" })
      setItineraryStatus("DRAFT")
      setStep("result")
      top()
    })
  }

  function handleSaveDraft(d: SavedPlanDraft) {
    if (!tripDetails) return
    const stored: StoredDraft = { ...d, mode, theme: mode === "auto" ? theme : CUSTOM_THEME, tripDetails: { ...tripDetails, budget: d.budget }, savedAt: new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" }) }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(stored))
      setStoredDraft(stored)
      setDraftNotice("Draft saved on this device. Open Itinerary again to continue it.")
    } catch {
      setDraftNotice("Couldn't save the draft in this browser.")
    }
  }

  function handleResumeDraft() {
    const d = storedDraft
    if (!d) return
    setMode(d.mode)
    setTheme(d.theme)
    setTripDetails(d.tripDetails)
    setError(null)
    startTransition(async () => {
      const result = await recalculateItineraryAction({ tripDetails: { ...d.tripDetails, theme: d.theme }, arrangement: d.arrangement, mealSelections: d.mealSelections, accommodationSelections: d.accommodationSelections })
      if (!result.success) { setError(result.error); return }
      if (d.mode === "custom") {
        setPicks([...d.arrangement].sort((a, b) => a.dayNumber - b.dayNumber || a.order - b.order).map(({ spotId, dayNumber }) => ({ spotId, dayNumber })))
        getCustomPlanSpotsAction().then((res) => { if (res.success) { setPlanSpots(res.data.spots); setHub(res.data.hub) } })
      }
      setItinerary({ ...result.data, status: "DRAFT" })
      setItineraryStatus("DRAFT")
      setStep("result")
      top()
    })
  }

  function handleThemeSelect(v: ThemeValue) {
    setPendingTheme(v)
    setConfirmOpen(true)
  }

  function handleConfirmGenerate() {
    if (!tripDetails || !pendingTheme) return
    setTheme(pendingTheme)
    setConfirmOpen(false)
    setError(null)
    startTransition(async () => {
      const result = await generateItineraryAction({ ...tripDetails, theme: pendingTheme })
      if (!result.success) {
        setError(result.error)
        return
      }
      setItinerary({ ...result.data, status: "DRAFT" })
      setItineraryStatus("DRAFT")
      setStep("result")
      window.scrollTo({ top: 0, behavior: "smooth" })
    })
  }

  function handleStartOver() {
    setStep("choose")
    setPicks([])
    setFocusDay(null)
    setTripDetails(null)
    setTheme("COMPLETE_CIRCUIT")
    setItinerary(null)
    setItineraryStatus("DRAFT")
    setError(null)
    setPendingTheme(null)
  }

  const STEPS = mode === "custom" ? CUSTOM_STEPS : AUTO_STEPS
  const currentIdx = STEPS.findIndex((s: { key: Step; label: string }) => s.key === step)
  const startPoint = tripDetails?.startingLat != null && tripDetails?.startingLng != null ? { lat: tripDetails.startingLat, lng: tripDetails.startingLng } : hub
  const selectedThemeConfig = THEMES.find((t) => t.value === (pendingTheme ?? theme))

  return (
    <>
    {step === "choose" && (
      <section className="relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden px-4 py-12 sm:py-16">
        {entryBackground && <Image src={entryBackground} alt="" fill priority sizes="100vw" quality={90} className="object-cover" />}
        {/* A subtle overlay keeps the heading readable */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/35" />
        <div className="relative mx-auto w-full max-w-6xl">
          <PlanChoice onChoose={handleChoose} savedDraft={storedDraft ? { name: storedDraft.mode === "custom" ? "Create Your Own Itinerary" : "Automated Itinerary", savedAt: storedDraft.savedAt } : null} onResume={handleResumeDraft} />
          {error && <p className="mt-4 text-center text-sm font-semibold text-white">{error}</p>}
          {isPending && <p role="status" className="mt-4 flex items-center justify-center gap-2 text-sm text-white"><Loader2 className="h-4 w-4 animate-spin" />Opening your saved draft…</p>}
        </div>
      </section>
    )}
    {step !== "choose" && (
    <div className="relative">
    <div id="builder" className="relative px-4 py-8 sm:py-10">
    <div className={cn("space-y-6 mx-auto transition-[max-width]", step === "result" || step === "spots" ? "max-w-7xl" : step === "details" || step === "arrange" ? "max-w-6xl" : "max-w-4xl")}>

      {/* Purple pill badge */}
      {step !== "result" && mode === "custom" && (
        <div className="flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-sm font-semibold text-amber-800">
            <MapIcon className="h-3.5 w-3.5" />
            Flexible · You choose, we assist
          </div>
          <h1 className="text-2xl font-bold text-stone-900 text-center">Create Your Own Itinerary</h1>
          <p className="text-sm text-stone-500 text-center max-w-lg">
            Pick your Naawan destinations and arrange your days — we&apos;ll work out routes, fares, dining, stay and costs.
          </p>
        </div>
      )}
      {step !== "result" && mode === "auto" && (
        <div className="flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-1.5 text-sm font-semibold text-violet-700">
            <Sparkles className="h-3.5 w-3.5" />
            ✦ AI-Powered Itinerary Generator
          </div>
          <h1 className="text-2xl font-bold text-stone-900 text-center">Automated Itinerary Builder</h1>
          <p className="text-sm text-stone-500 text-center max-w-lg">
            Tell us your preferences and budget — we&apos;ll create the perfect Naawan tourism experience automatically
          </p>
        </div>
      )}

      {/* Stepper */}
      {step !== "result" && (
        <div className="print:hidden">
          <div className={cn("relative flex items-center justify-between mx-auto", mode === "custom" ? "max-w-lg" : "max-w-xs")}>
            {/* Dashed connector lines */}
            <div className={cn("absolute top-4 flex gap-0", mode === "custom" ? "left-[calc(12.5%+8px)] right-[calc(12.5%+8px)]" : "left-[calc(16.666%+8px)] right-[calc(16.666%+8px)]")}>
              <div className="flex-1 border-t-2 border-stone-300" />
            </div>

            {STEPS.map((s: { key: Step; label: string }, idx: number) => {
              const done = idx < currentIdx
              const active = idx === currentIdx
              return (
                <div key={s.key} className="flex flex-col items-center gap-1.5 flex-1 relative z-10">
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-300",
                      done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : active
                        ? "border-emerald-600 bg-emerald-600 text-white ring-4 ring-emerald-100"
                        : "border-stone-300 bg-white text-stone-400"
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <span className="text-xs font-bold">{idx + 1}</span>
                    )}
                  </div>
                  <p className={cn(
                    "text-xs font-medium text-center",
                    active ? "text-emerald-700 font-semibold" : done ? "text-emerald-600" : "text-stone-400"
                  )}>
                    {s.label}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Step content */}
      {step === "details" && (
        <TripDetailsForm
          defaultValues={tripDetails ?? undefined}
          onNext={handleDetailsNext}
        />
      )}
      {step === "details" && (
        <div className="text-center">
          <button type="button" onClick={() => { setStep("choose"); top() }} className="text-sm font-semibold text-stone-500 hover:text-stone-800 hover:underline">← Choose a different way to plan</button>
        </div>
      )}

      {step === "spots" && tripDetails && (
        planSpots ? (
          <CustomSpotPicker spots={planSpots} numberOfDays={tripDetails.numberOfDays} picks={picks} onChange={setPicks} focusDay={focusDay}
            onBack={() => { setFocusDay(null); setStep(focusDay ? "arrange" : "details"); top() }}
            onContinue={() => { setFocusDay(null); setStep("arrange"); top() }} />
        ) : (
          <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-emerald-600" /></div>
        )
      )}

      {step === "arrange" && tripDetails && planSpots && (
        <>
          <CustomDayPlanner spots={planSpots} numberOfDays={tripDetails.numberOfDays} picks={picks} onChange={setPicks} start={startPoint}
            onAddToDay={(d) => { setFocusDay(d); setStep("spots"); top() }}
            onBack={() => { setStep("spots"); top() }}
            onBuild={() => buildCustom()} building={isPending} />
          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        </>
      )}

      {step === "theme" && (
        <div className="space-y-6">
          {/* Theme selection card */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="px-6 py-5 border-b border-stone-100">
              <h2 className="text-lg font-bold text-stone-900">Step 2: Choose Your Theme</h2>
              <p className="text-sm text-stone-500 mt-0.5">Select your travel style — we&apos;ll tailor your stops and route to match</p>
            </div>
            <div className="p-6">
              <ThemeSelector value={theme} onChange={handleThemeSelect} />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="rounded-xl px-6 h-12 text-base"
              onClick={() => setStep("details")}
              disabled={isPending}
            >
              Back to Trip Details
            </Button>
          </div>
        </div>
      )}

      {/* AI generation loading screen */}
      {isPending && mode === "auto" && step === "theme" && (
        <div className="flex flex-col items-center justify-center py-20 space-y-6">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-violet-100" />
            <div className="absolute inset-0 rounded-full border-4 border-violet-600 border-t-transparent animate-spin" />
            <Sparkles className="h-8 w-8 text-violet-600" />
          </div>
          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-stone-900">Building Your Itinerary…</h3>
            <p className="text-sm text-stone-500 max-w-xs">
              Our AI is picking the best spots, calculating routes, and generating personalized tips for you.
            </p>
          </div>
          <div className="flex flex-col gap-2 w-full max-w-xs">
            {["Finding matching destinations", "Calculating travel routes", "Generating AI tips", "Estimating costs"].map((label, i) => (
              <div key={label} className="flex items-center gap-3 rounded-xl bg-violet-50 border border-violet-100 px-4 py-2.5">
                <Loader2 className="h-4 w-4 text-violet-500 animate-spin shrink-0" style={{ animationDelay: `${i * 0.2}s` }} />
                <span className="text-sm text-violet-700 font-medium">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === "result" && itinerary && tripDetails && !isPending && (
        <>
          {draftNotice && <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{draftNotice}</p>}
          <GeneratedItineraryView
            itinerary={itinerary}
            tripDetails={tripDetails}
            onStartOver={handleStartOver}
            onStatusChange={setItineraryStatus}
            onChangeTheme={mode === "auto" ? () => { setPendingTheme(null); setStep("theme"); top() } : undefined}
            onEditDetails={() => { setStep("details"); top() }}
            planLabel={mode === "custom" ? CUSTOM_PLAN_LABEL : undefined}
            onEditDestinations={mode === "custom" ? (arr) => {
              setPicks([...arr].sort((a, b) => a.dayNumber - b.dayNumber || a.order - b.order).map(({ spotId, dayNumber }) => ({ spotId, dayNumber })))
              setStep("arrange")
              top()
            } : undefined}
            onSaveDraft={handleSaveDraft}
          />
        </>
      )}

      {/* Theme Confirmation Modal */}
      <Dialog open={confirmOpen} onOpenChange={(open) => { if (!isPending) setConfirmOpen(open) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Your Theme</DialogTitle>
            <p className="text-sm text-stone-500 pt-1">Ready to generate your itinerary?</p>
          </DialogHeader>

          {selectedThemeConfig && (
            <div className={cn(
              "flex items-start gap-3 rounded-2xl border-2 p-4",
              "border-teal-400 bg-teal-50"
            )}>
              <div className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                selectedThemeConfig.iconBg
              )}>
                <selectedThemeConfig.icon className="h-5 w-5" style={{ color: selectedThemeConfig.color }} />
              </div>
              <div>
                <p className="font-bold text-stone-900 text-sm">{selectedThemeConfig.label}</p>
                <p className="text-xs text-stone-500 mt-0.5">{selectedThemeConfig.desc}</p>
              </div>
            </div>
          )}

          {tripDetails && (
            <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2">
              <p className="text-xs font-bold text-stone-500 uppercase tracking-wide">Your Trip Details:</p>
              <div className="flex justify-between text-sm">
                <span className="text-stone-600">Duration</span>
                <span className="font-semibold text-stone-900">{tripDetails.numberOfDays} day{tripDetails.numberOfDays !== 1 ? "s" : ""}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-600">Travelers</span>
                <span className="font-semibold text-stone-900">
                  {tripDetails.adultCount + tripDetails.childCount + tripDetails.seniorCount} people
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-stone-600">Budget</span>
                <span className="font-semibold text-stone-900">{formatCurrency(tripDetails.budget)}</span>
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={() => setConfirmOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold"
              onClick={handleConfirmGenerate}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                "✦ Generate"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </div>
    </div>
    )}
    </>
  )
}
