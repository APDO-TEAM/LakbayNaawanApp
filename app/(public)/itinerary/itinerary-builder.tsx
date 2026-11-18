"use client"

import { useCallback, useRef, useState } from "react"
import Image from "next/image"
import { ArrowRight, Sparkles } from "lucide-react"
import { THEMES, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView } from "@/components/features/itinerary/generated-itinerary"
import {
  UnifiedPlanner, answersFromTrip, defaultAnswers,
  type PlannerAnswers, type PlannerResult, type PlannerScreen,
} from "@/components/features/itinerary/unified-planner"
import type { GenerateItineraryInput, TripDetailsInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary, ItineraryStatus } from "@/lib/services/itinerary.service"
import type { Priority } from "@/lib/services/route-optimizer"
import { SavePlanButton } from "@/components/features/tourist/save-plan-button"
import { GuestSaveDraftButton } from "@/components/features/itinerary/guest-save-draft-button"
import { AnotherPlanPrompt } from "@/components/features/itinerary/another-plan-prompt"
import { canStartNewPlanAction, claimReadyMadeAction } from "./actions"
import type { PlanSnapshot } from "@/lib/services/tourist-plans.service"

// The unified itinerary planner (#162): the Naawan sunset with one Plan My Itinerary button that
// opens the planner pop-up (Ready-Made Itinerary or Choose My Tourist Spots). Both lead to the same
// results page. The old long trip-details form and Create Your Own builder are gone.

export type PlanMode = "auto" | "custom"

interface ItineraryBuilderProps {
  /** Full-bleed photo behind the entry (Revision Report v4 §3) */
  entryBackground?: string
  /** Opened from a tourist spot's Plan My Itinerary (#164, #162 §14): the planner with this spot chosen */
  initialSpot?: { id: string; name: string }
  /** Signed-in Tourist Account: Save to My Plans (#177) */
  tourist?: boolean
  /** A plan from My Plans, reopened where it was left (#177) */
  resumePlan?: { id: string; name: string; planStatus: "DRAFT" | "SAVED"; snapshot: PlanSnapshot }
  /** New Itinerary in the Tourist Account opens one of the two methods directly (#177 §5) */
  startMode?: PlanMode
}

// The theme pictures of the Ready-Made cards (#212), behind the itinerary header (#214)
const THEME_IMAGE: Partial<Record<ThemeValue, string>> = {
  COMPLETE_CIRCUIT: "/themes/complete-tourism-circuit.jpg", MOUNTAIN_ADVENTURE: "/themes/mountain-adventure.jpg",
  RELAXATION_WELLNESS: "/themes/relaxation-wellness.jpg", NATURE_WATERFALLS: "/themes/nature-waterfalls.jpg",
}

const PRIORITY_LABEL: Record<Priority, string> = { SAVE_MONEY: "Save Money", SAVE_TIME: "Save Time" }

/** A plan's stops, in visiting order */
const stopPicks = (it: GeneratedItinerary) => it.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [{ spotId: e.stop.spot.id, dayNumber: d.dayNumber }] : [])))
const stopIds = (it: GeneratedItinerary) => stopPicks(it).map((p) => p.spotId)

export function ItineraryBuilder({ entryBackground, initialSpot, tourist = false, resumePlan, startMode }: ItineraryBuilderProps) {
  const snap = resumePlan?.snapshot
  const [mode, setMode] = useState<PlanMode>(snap?.mode ?? "custom")
  const [planId, setPlanId] = useState<string | null>(resumePlan?.id ?? null)
  const [planName, setPlanName] = useState<string>(resumePlan?.name ?? "")
  const latestItinerary = useRef<GeneratedItinerary | null>(snap?.itinerary ?? null)
  const [tripDetails, setTripDetails] = useState<TripDetailsInput | null>(snap?.tripDetails ?? null)
  const [theme, setTheme] = useState<ThemeValue>((snap?.theme as ThemeValue | undefined) ?? "COMPLETE_CIRCUIT")
  const [priority, setPriority] = useState<Priority | null>(snap?.priority ?? null)
  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(snap?.itinerary ?? null)
  // Ready-made preview not yet accepted: shows Use This Itinerary / Personalize This Trip
  const [preview, setPreview] = useState(false)
  // Personalizing a ready-made theme keeps it a theme plan
  const [personalizing, setPersonalizing] = useState(false)
  // The plan being customized: its order is kept unless spots, days or priority change
  const [customizing, setCustomizing] = useState<{ picks: { spotId: string; dayNumber: number }[]; days: number; priority: Priority | null } | null>(null)
  // A fresh plan is a draft the tourist reviews and edits; the result view flips this to FINAL
  const [itineraryStatus, setItineraryStatus] = useState<ItineraryStatus>(snap?.itinerary.status === "FINAL" ? "FINAL" : "DRAFT")
  // Remounts the results view for each new plan so its local edit state starts fresh
  const [planKey, setPlanKey] = useState(0)
  // Guest one-free-plan (#162): the token of the guest's own plan (edits of it never count)
  const [planToken, setPlanToken] = useState<string | null>(null)
  const [promptOpen, setPromptOpen] = useState(false)
  const followItinerary = useCallback((it: GeneratedItinerary) => { latestItinerary.current = it }, [])

  const opensDirectly = !snap && (!!initialSpot || !!startMode)
  const [plannerOpen, setPlannerOpen] = useState(opensDirectly)
  const [screen, setScreen] = useState<PlannerScreen>(initialSpot || startMode === "custom" ? "spots" : startMode === "auto" ? "themes" : "method")
  const [answers, setAnswers] = useState<PlannerAnswers>(() => defaultAnswers(initialSpot ? { spotIds: [initialSpot.id] } : {}))

  function top() { window.scrollTo({ top: 0, behavior: "smooth" }) }

  function openPlanner(at: PlannerScreen, a?: PlannerAnswers) {
    if (a) setAnswers(a)
    setScreen(at)
    setPlannerOpen(true)
  }

  function handlePlanned(r: PlannerResult) {
    setTripDetails(r.tripDetails)
    setItinerary(r.itinerary)
    latestItinerary.current = r.itinerary
    setItineraryStatus("DRAFT")
    setPlanKey((k) => k + 1)
    if (r.kind === "spots" && r.planToken !== undefined) setPlanToken(r.planToken)
    if (r.kind === "ready-made") {
      setMode("auto"); setTheme(r.theme); setPriority(null); setPreview(true)
    } else {
      setMode(personalizing ? "auto" : "custom")
      // A kept order wasn't chosen by a priority, so a plan without one stays without one
      setTheme(r.answers.theme); setPriority(r.keptOrder ? customizing?.priority ?? null : r.answers.priority); setPreview(false)
    }
    setPlannerOpen(false)
    top()
  }

  // Personalize / Edit trip details: the two panels, prefilled from the current plan
  function personalize(at: PlannerScreen = "spots") {
    if (!tripDetails) return
    setPersonalizing(mode === "auto")
    const current = latestItinerary.current ?? itinerary
    setCustomizing(current ? { picks: stopPicks(current), days: tripDetails.numberOfDays, priority } : null)
    // The steps open with this plan's own schedule: its days, arrival times and visit lengths (#216)
    const to24 = (t: string) => {
      const m = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
      return m ? `${String((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0")}:${m[2]}` : "08:00"
    }
    const schedule = current ? current.days.flatMap((d) => d.timeline.flatMap((e) => e.type === "STOP"
      ? [{ spotId: e.stop.spot.id, dayNumber: d.dayNumber, order: e.stop.order, arrivalTime: to24(e.stop.estimatedArrivalTime), durationMinutes: e.stop.estimatedDurationMinutes }]
      : [])) : null
    openPlanner(at, answersFromTrip({ ...tripDetails, theme } as GenerateItineraryInput, current ? stopIds(current) : [], { priority: priority ?? "SAVE_MONEY", schedule: schedule?.length ? schedule : null }))
  }

  async function handleNewPlan(at: PlannerScreen = "method") {
    // Guests get one free plan; another one asks them to sign in, keeping this one on screen (#162)
    if (!tourist) {
      const r = await canStartNewPlanAction()
      if (r.success && !r.data.allowed) { setPromptOpen(true); return }
    }
    // A new plan is a new My Plans entry (#177); the current plan stays on screen until a new one is made
    setPlanId(null)
    setPlanName("")
    setPersonalizing(false)
    setCustomizing(null)
    openPlanner(at, defaultAnswers())
  }

  const themeLabel = THEMES.find((t) => t.value === theme)?.label ?? "Naawan"
  const planLabel = mode === "custom"
    ? { label: "My Chosen Tourist Spots", desc: priority ? `Travel priority: ${PRIORITY_LABEL[priority]} — the visiting order was worked out for you.` : "Your chosen destinations." }
    : undefined

  const planner = (
    <>
    <AnotherPlanPrompt open={promptOpen} onClose={() => setPromptOpen(false)} />
    <UnifiedPlanner open={plannerOpen} onOpenChange={setPlannerOpen} screen={screen} onScreenChange={setScreen}
      answers={answers} onAnswersChange={setAnswers} onPlanned={handlePlanned} current={customizing}
      personalizeTheme={personalizing ? { value: theme, label: themeLabel } : null}
      planToken={planToken} onSignInRequired={() => { setPlannerOpen(false); setPromptOpen(true) }} />
    </>
  )

  if (!itinerary || !tripDetails) {
    return (
      <section className="relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden px-4 py-12 sm:py-16">
        {entryBackground && <Image src={entryBackground} alt="" fill priority sizes="100vw" quality={90} className="object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/35" />
        <div className="relative mx-auto w-full max-w-4xl text-center text-white [text-shadow:0_2px_12px_rgba(0,0,0,.35)]">
          <p className="text-xs sm:text-base font-medium uppercase tracking-[0.35em] text-white/90">Plan · Explore · Experience</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-3xl sm:text-5xl lg:text-6xl font-bold leading-tight">
            Plan your <span className="text-emerald-200">Naawan</span> trip
          </h1>
          <p className="mt-3 text-base sm:text-xl text-white/95">Pick a ready-made itinerary or choose your own tourist spots — we&apos;ll handle the route, schedule and costs.</p>
          <button type="button" onClick={() => openPlanner(initialSpot ? "spots" : "method")}
            className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-8 py-4 text-lg font-semibold text-white shadow-2xl shadow-black/30 transition hover:bg-emerald-800 [text-shadow:none]">
            <Sparkles className="h-5 w-5" />Plan My Itinerary<ArrowRight className="h-5 w-5" />
          </button>
        </div>
        {planner}
      </section>
    )
  }

  return (
    <div className="relative">
      <div id="builder" className="relative px-4 py-8 sm:py-10">
        <div className="mx-auto max-w-7xl space-y-6">


          <GeneratedItineraryView
            key={planKey}
            itinerary={itinerary}
            tripDetails={tripDetails}
            onStartOver={handleNewPlan}
            onStatusChange={async (st) => {
              setItineraryStatus(st)
              // A guest finalizing a ready-made preview makes it their plan; the preview alone never counted (#162, #214)
              if (st === "FINAL" && preview && !tourist) {
                const r = await claimReadyMadeAction(planToken)
                if (!r.success) { if (r.error === "SIGN_IN_REQUIRED") setPromptOpen(true); return }
                setPlanToken(r.data.planToken)
              }
              if (st === "FINAL") setPreview(false)
            }}
            onPersonalize={() => personalize("spots")}
            hero={mode === "auto" ? {
              eyebrow: "Ready-Made Itinerary", title: themeLabel,
              subtitle: `A prepared ${itinerary.numberOfDays}-day plan from ${itinerary.startingLocation}.`,
              image: THEME_IMAGE[theme] ?? null,
              back: { label: "Back to Itinerary Themes", onClick: () => void handleNewPlan("themes") },
            } : {
              eyebrow: "My Itinerary", title: "My Chosen Tourist Spots",
              subtitle: `A ${itinerary.numberOfDays}-day plan from ${itinerary.startingLocation}, in the order planned for you.`,
              // The first destination's photo for a plan of chosen spots
              image: itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" && e.stop.spot.coverImage ? [e.stop.spot.coverImage] : [])))[0] ?? null,
              back: { label: "New Plan", onClick: () => void handleNewPlan() },
            }}
            initialStatus={itineraryStatus}
            onChange={followItinerary}
            accountActions={tourist ? (
              <SavePlanButton planId={planId} finalized={itineraryStatus === "FINAL"}
                defaultName={planName || (mode === "custom" ? "My Naawan Trip" : `${themeLabel} Trip`)}
                getSnapshot={() => (latestItinerary.current && tripDetails ? {
                  version: 1, mode, theme, tripDetails, priority: priority ?? undefined,
                  picks: stopPicks(latestItinerary.current),
                  itinerary: latestItinerary.current,
                } : null)}
                onSaved={(id, name) => { setPlanId(id); setPlanName(name) }} />
            ) : (
              // Guests can save too: they're asked to create an account or sign in first (#211)
              <GuestSaveDraftButton finalized={itineraryStatus === "FINAL"}
                defaultName={mode === "custom" ? "My Naawan Trip" : `${themeLabel} Trip`}
                getSnapshot={() => (latestItinerary.current && tripDetails ? {
                  version: 1, mode, theme, tripDetails, priority: priority ?? undefined,
                  picks: stopPicks(latestItinerary.current),
                  itinerary: { ...latestItinerary.current, status: itineraryStatus },
                } : null)} />
            )}
            onEditDetails={() => personalize("trip")}
            planLabel={planLabel}
            travelPriority={priority ? PRIORITY_LABEL[priority] : undefined}
            onOptimized={setPriority}
            planToken={planToken}
            onEditDestinations={() => personalize("spots")}
          />
        </div>
      </div>
      {planner}
    </div>
  )
}
