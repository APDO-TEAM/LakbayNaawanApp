"use client"

import { useState, useTransition } from "react"
import { Loader2, Sparkles, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripDetailsForm } from "@/components/features/itinerary/trip-details-form"
import { ThemeSelector, THEMES, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView } from "@/components/features/itinerary/generated-itinerary"
import { generateItineraryAction } from "./actions"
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

type Step = "details" | "theme" | "result"

const STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Trip Details" },
  { key: "theme", label: "Choose Theme" },
  { key: "result", label: "Review" },
]

interface ItineraryBuilderProps {
  travelGuideCities?: string[]
}

export function ItineraryBuilder({ travelGuideCities = [] }: ItineraryBuilderProps) {
  const [step, setStep] = useState<Step>("details")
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

  function handleDetailsNext(data: TripDetailsInput) {
    setTripDetails(data)
    setStep("theme")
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
    setStep("details")
    setTripDetails(null)
    setTheme("COMPLETE_CIRCUIT")
    setItinerary(null)
    setItineraryStatus("DRAFT")
    setError(null)
    setPendingTheme(null)
  }

  const currentIdx = STEPS.findIndex((s: { key: Step; label: string }) => s.key === step)
  const selectedThemeConfig = THEMES.find((t) => t.value === (pendingTheme ?? theme))

  return (
    <div className={cn("space-y-6 mx-auto transition-[max-width]", step === "result" ? "max-w-7xl" : step === "details" ? "max-w-6xl" : "max-w-4xl")}>
      {/* Purple pill badge */}
      {step !== "result" && (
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
          <div className="relative flex items-center justify-between max-w-xs mx-auto">
            {/* Dashed connector lines */}
            <div className="absolute top-4 left-[calc(16.666%+8px)] right-[calc(16.666%+8px)] flex gap-0">
              <div className="flex-1 border-t-2 border-dashed border-stone-300" />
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
                        ? "border-violet-600 bg-violet-600 text-white"
                        : active
                        ? "border-violet-600 bg-violet-600 text-white ring-4 ring-violet-100"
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
                    active ? "text-violet-700 font-semibold" : done ? "text-violet-500" : "text-stone-400"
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
          travelGuideCities={travelGuideCities}
        />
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
      {isPending && (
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
          <div className="print:hidden flex items-center justify-center gap-2 text-xs font-medium">
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1",
              itineraryStatus === "DRAFT" ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-500"
            )}>
              <span className="font-bold">1</span> Review &amp; edit draft
            </span>
            <span className="text-stone-300">→</span>
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1",
              itineraryStatus === "FINAL" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"
            )}>
              <span className="font-bold">2</span> Finalize
            </span>
            <span className="text-stone-300">→</span>
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1",
              itineraryStatus === "FINAL" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"
            )}>
              <span className="font-bold">3</span> Save / Print / Download
            </span>
          </div>
          <GeneratedItineraryView
            itinerary={itinerary}
            tripDetails={tripDetails}
            onStartOver={handleStartOver}
            onStatusChange={setItineraryStatus}
            onChangeTheme={() => { setPendingTheme(null); setStep("theme"); window.scrollTo({ top: 0, behavior: "smooth" }) }}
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
  )
}
