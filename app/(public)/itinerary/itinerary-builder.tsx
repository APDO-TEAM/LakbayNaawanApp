"use client"

import { useCallback, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bookmark } from "lucide-react"
import { PLAN_BUTTON_CLASS, PlanButtonLabel, PlanHero } from "@/components/features/home/plan-hero"
import { THEMES, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView } from "@/components/features/itinerary/generated-itinerary"
import {
  UnifiedPlanner, answersFromTrip, defaultAnswers,
  type PlannerAnswers, type PlannerResult, type PlannerScreen,
} from "@/components/features/itinerary/unified-planner"
import type { GenerateItineraryInput, TripDetailsInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary, ItineraryStatus } from "@/lib/services/itinerary.service"
import type { RouteOrder as Priority } from "@/lib/services/route-optimizer"
import { SaveItineraryButton } from "@/components/features/itinerary/save-itinerary-button"
import type { VisitorSnapshot } from "@/lib/services/visitor-plans.service"

// The unified itinerary planner (#162): the Naawan sunset with one Plan My Itinerary button that
// opens the planner pop-up (Ready-Made Itinerary or Choose My Tourist Spots). Both lead to the same
// results page. The old long trip-details form and Create Your Own builder are gone.

export type PlanMode = "auto" | "custom"

interface ItineraryBuilderProps {
  /** Full-bleed photo behind the entry (Revision Report v4 §3) */
  /** Opened from a tourist spot's Plan My Itinerary (#164, #162 §14): the planner with this spot chosen */
  initialSpot?: { id: string; name: string }
  /** A saved itinerary opened by its private key (#241): shown as saved, ready to download */
  savedPlan?: { key: string; name: string; snapshot: VisitorSnapshot }
  /** Use This Itinerary on another visitor's shared plan (#242 §5): a separate working copy, as a draft */
  usePlan?: { key: string; name: string; snapshot: VisitorSnapshot }
  /** Opens one of the planner's methods directly */
  startMode?: PlanMode
  /** Open the Plan My Itinerary pop-up on arrival (from the homepage) */
  openPlanner?: boolean
}

// The theme pictures of the Ready-Made cards (#212), behind the itinerary header (#214)
const THEME_IMAGE: Partial<Record<ThemeValue, string>> = {
  COMPLETE_CIRCUIT: "/themes/complete-tourism-circuit.jpg", MOUNTAIN_ADVENTURE: "/themes/mountain-adventure.jpg",
  RELAXATION_WELLNESS: "/themes/relaxation-wellness.jpg", NATURE_WATERFALLS: "/themes/nature-waterfalls.jpg",
}

const PRIORITY_LABEL: Record<Priority, string> = { NEARBY_FIRST: "Nearby First", FARTHEST_FIRST: "Farthest First" }
// Plans saved before #265 carry Save Money / Save Time: they read as Nearby First
const routeOrderOf = (p: string | null | undefined): Priority | null => (p === "FARTHEST_FIRST" ? "FARTHEST_FIRST" : p ? "NEARBY_FIRST" : null)

/** A plan's stops, in visiting order */
const stopPicks = (it: GeneratedItinerary) => it.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [{ spotId: e.stop.spot.id, dayNumber: d.dayNumber }] : [])))
// The days and, per day, the tourist spots in order: a change here makes the plan the visitor's own (#323, #414)
const routeOf = (it: GeneratedItinerary) => JSON.stringify(it.days.map((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop.spot.id] : []))))
const stopIds = (it: GeneratedItinerary) => stopPicks(it).map((p) => p.spotId)

export function ItineraryBuilder({ initialSpot, savedPlan, usePlan, startMode, openPlanner: openOnArrival = false }: ItineraryBuilderProps) {
  const router = useRouter()
  const snap = savedPlan?.snapshot ?? usePlan?.snapshot
  // The shared itinerary this working copy came from; the original is never changed
  const basedOn = usePlan?.key ?? snap?.basedOn ?? null
  // A shared plan in use opens as a draft to review and finalize
  const loaded = snap ? (usePlan ? { ...snap.itinerary, status: "DRAFT" as const } : snap.itinerary) : null
  const [mode, setMode] = useState<PlanMode>(snap?.mode ?? "custom")
  // Saved without an account (#241): the key of the plan as last saved; any change clears it, so the
  // changed plan is a new copy to save (#242 §9)
  const [savedKey, setSavedKey] = useState<string | null>(savedPlan?.key ?? null)
  const [planName, setPlanName] = useState<string>(savedPlan?.name ?? usePlan?.name ?? "")
  // Opened from My Saved Itineraries (#409): Back returns there, also after personalizing it; a new plan doesn't
  const [fromSaved, setFromSaved] = useState(!!savedPlan)
  // The visitor made or changed this plan (only such plans may be shared, #242 §2)
  const [customized, setCustomized] = useState<boolean>(!!usePlan || (snap?.customized ?? false))
  const baseline = useRef<GeneratedItinerary | null>(loaded)
  const latestItinerary = useRef<GeneratedItinerary | null>(loaded)
  const [tripDetails, setTripDetails] = useState<TripDetailsInput | null>(snap?.tripDetails ?? null)
  const [theme, setTheme] = useState<ThemeValue>((snap?.theme as ThemeValue | undefined) ?? "COMPLETE_CIRCUIT")
  const [priority, setPriority] = useState<Priority | null>(routeOrderOf(snap?.priority))
  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(loaded)
  // Personalizing a ready-made theme keeps it a theme plan
  const [personalizing, setPersonalizing] = useState(false)
  // The plan being customized: its order is kept unless spots, days or priority change
  const [customizing, setCustomizing] = useState<{ picks: { spotId: string; dayNumber: number }[]; days: number; priority: Priority | null } | null>(null)
  // A fresh plan is a draft the tourist reviews and edits; the result view flips this to FINAL
  const [itineraryStatus, setItineraryStatus] = useState<ItineraryStatus>(!usePlan && snap?.itinerary.status === "FINAL" ? "FINAL" : "DRAFT")
  // Remounts the results view for each new plan so its local edit state starts fresh
  const [planKey, setPlanKey] = useState(0)
  const followItinerary = useCallback((it: GeneratedItinerary) => {
    latestItinerary.current = it
    // An edit on the results page: a changed plan (a new copy to save; the visitor's own version)
    if (baseline.current && it !== baseline.current && it.days !== baseline.current.days) {
      baseline.current = it
      setSavedKey(null)
      setCustomized(true)
    }
  }, [])

  const opensDirectly = !snap && (!!initialSpot || !!startMode || openOnArrival)
  const [plannerOpen, setPlannerOpen] = useState(opensDirectly)
  const [screen, setScreen] = useState<PlannerScreen>(initialSpot || startMode === "custom" ? "trip" : startMode === "auto" ? "themes" : "method")
  const [answers, setAnswers] = useState<PlannerAnswers>(() => defaultAnswers(initialSpot ? { spotIds: [initialSpot.id] } : {}))

  function top() { window.scrollTo({ top: 0, behavior: "smooth" }) }

  function openPlanner(at: PlannerScreen, a?: PlannerAnswers) {
    if (a) setAnswers(a)
    setScreen(at)
    setPlannerOpen(true)
  }

  function handlePlanned(r: PlannerResult) {
    const before = latestItinerary.current
    setTripDetails(r.tripDetails)
    setItinerary(r.itinerary)
    latestItinerary.current = r.itinerary
    baseline.current = r.itinerary
    setItineraryStatus("DRAFT")
    setPlanKey((k) => k + 1)
    setSavedKey(null)
    if (!customizing) setFromSaved(false)
    // Choose My Tourist Spots, or a personalized ready-made plan, is the visitor's own
    // #414: Personalize finished without a change keeps the plan as it was — not shareable until something changes
    if (customizing && before) setCustomized((c) => c || routeOf(before) !== routeOf(r.itinerary))
    else setCustomized(r.kind === "spots")
    if (r.kind === "ready-made") {
      setMode("auto"); setTheme(r.theme); setPriority(r.priority ?? null)
    } else {
      setMode(personalizing ? "auto" : "custom")
      // A kept order wasn't chosen by a priority, so a plan without one stays without one
      setTheme(r.answers.theme); setPriority(r.keptOrder ? customizing?.priority ?? null : r.answers.priority)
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
    openPlanner(at, answersFromTrip({ ...tripDetails, theme } as GenerateItineraryInput, current ? stopIds(current) : [], { priority: priority ?? "NEARBY_FIRST", schedule: schedule?.length ? schedule : null }))
  }

  // Back to Itinerary (#243 §8–9): the main Itinerary page, without reopening the planner pop-up
  function backToItinerary() {
    setPlannerOpen(false)
    setItinerary(null)
    setTripDetails(null)
    setSavedKey(null)
    setPlanName("")
    setPersonalizing(false)
    setCustomizing(null)
    // A new plan from there starts fresh (Choose My Tourist Spots starts empty)
    setAnswers(defaultAnswers())
    setScreen("method")
    router.replace("/itinerary", { scroll: true })
    top()
  }

  // Back to My Saved Itineraries (#409): the list, as saved on this browser
  const backToSaved = { label: "Back to My Saved Itineraries", onClick: () => router.push("/itinerary/saved") }

  async function handleNewPlan(at: PlannerScreen = "method") {
    // As many plans as the visitor likes (#241); the current plan stays on screen until a new one is made
    setPlanName("")
    setPersonalizing(false)
    setCustomizing(null)
    openPlanner(at, defaultAnswers())
  }

  const themeLabel = THEMES.find((t) => t.value === theme)?.label ?? "Naawan"
  const planLabel = mode === "custom"
    ? { label: "My Chosen Tourist Spots", desc: priority ? `Route order: ${PRIORITY_LABEL[priority]} — arranged from Naawan Bus Terminal.` : "Your chosen destinations." }
    : undefined

  const planner = (
    <>
    <UnifiedPlanner open={plannerOpen} onOpenChange={setPlannerOpen} screen={screen} onScreenChange={setScreen}
      answers={answers} onAnswersChange={setAnswers} onPlanned={handlePlanned} current={customizing}
      personalizeTheme={personalizing ? { value: theme, label: themeLabel } : null}
 />
    </>
  )

  if (!itinerary || !tripDetails) {
    return (
      // The same hero as the homepage (#272), without its search, numbers, scroll arrow and feedback button
      <PlanHero action={
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => openPlanner(initialSpot ? "trip" : "method")} className={PLAN_BUTTON_CLASS.replace("mt-8 ", "")}><PlanButtonLabel /></button>
          {/* #321: the itineraries saved on this browser, without making a new one (Itinerary page only) */}
          <Link href="/itinerary/saved"
            className="inline-flex items-center gap-3 rounded-2xl border border-white/90 bg-transparent px-8 py-[15px] text-lg font-bold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60 [text-shadow:none] sm:px-10">
            <Bookmark aria-hidden className="h-5 w-5" />My Saved Itineraries
          </Link>
        </div>
      }>
        {planner}
      </PlanHero>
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
            onStatusChange={(st) => {
              setItineraryStatus(st)
            }}
            onPersonalize={() => personalize("spots")}
            hero={usePlan && basedOn ? {
              // A shared itinerary in use (#242): its title, back to where it was found
              eyebrow: "Shared Itinerary", title: planName || "Shared Itinerary",
              subtitle: `A ${itinerary.numberOfDays}-day plan from ${itinerary.startingLocation}, shared by a traveler. Review it, then finalize.`,
              image: itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" && e.stop.spot.coverImage ? [e.stop.spot.coverImage] : [])))[0] ?? null,
              back: { label: "Back to Explore Other Itineraries", onClick: () => router.push("/itinerary/explore") },
            } : mode === "auto" ? {
              eyebrow: "Ready-Made Itinerary", title: themeLabel,
              subtitle: `A prepared ${itinerary.numberOfDays}-day plan from ${itinerary.startingLocation}.`,
              image: THEME_IMAGE[theme] ?? null,
              back: fromSaved ? backToSaved : { label: "Back to Itinerary", onClick: backToItinerary },
            } : {
              eyebrow: "My Itinerary", title: planName || "My Chosen Tourist Spots",
              subtitle: `A ${itinerary.numberOfDays}-day plan from ${itinerary.startingLocation}, in the order planned for you.`,
              // The first destination's photo for a plan of chosen spots
              image: itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" && e.stop.spot.coverImage ? [e.stop.spot.coverImage] : [])))[0] ?? null,
              back: fromSaved ? backToSaved : { label: "Back to Itinerary", onClick: backToItinerary },
            }}
            initialStatus={itineraryStatus}
            onChange={followItinerary}
            // Save Itinerary once it's finalized — no account or sign-in (#241, #242)
            accountActions={itineraryStatus === "FINAL" ? (
              <SaveItineraryButton savedKey={savedKey} themeLabel={mode === "auto" ? themeLabel : undefined}
                defaultName={planName}
                getSnapshot={() => (latestItinerary.current && tripDetails ? {
                  version: 1, mode, theme, tripDetails, priority: priority ?? undefined,
                  picks: stopPicks(latestItinerary.current),
                  itinerary: { ...latestItinerary.current, status: "FINAL" },
                  customized: customized || mode === "custom",
                  basedOn,
                } : null)}
                onSaved={(key, name) => { setSavedKey(key); setPlanName(name) }} />
            ) : null}
            onEditDetails={() => personalize("trip")}
            planLabel={planLabel}
            travelPriority={priority ? PRIORITY_LABEL[priority] : undefined}
            onOptimized={setPriority}
            onEditDestinations={() => personalize("spots")}
          />
        </div>
      </div>
      {planner}
    </div>
  )
}
