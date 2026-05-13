"use client"

import { useState, useTransition } from "react"
import { ChevronRight, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripDetailsForm } from "@/components/features/itinerary/trip-details-form"
import { ThemeSelector, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView } from "@/components/features/itinerary/generated-itinerary"
import { generateItineraryAction } from "./actions"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import { cn } from "@/lib/utils"

type Step = "details" | "theme" | "result"

const STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Trip Details" },
  { key: "theme", label: "Choose Theme" },
  { key: "result", label: "Your Itinerary" },
]

export function ItineraryBuilder() {
  const [step, setStep] = useState<Step>("details")
  const [tripDetails, setTripDetails] = useState<TripDetailsInput | null>(null)
  const [theme, setTheme] = useState<ThemeValue>("COMPLETE_CIRCUIT")
  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleDetailsNext(data: TripDetailsInput) {
    setTripDetails(data)
    setStep("theme")
  }

  function handleGenerate() {
    if (!tripDetails) return
    setError(null)
    startTransition(async () => {
      const result = await generateItineraryAction({ ...tripDetails, theme })
      if (!result.success) {
        setError(result.error)
        return
      }
      setItinerary(result.data)
      setStep("result")
      window.scrollTo({ top: 0, behavior: "smooth" })
    })
  }

  function handleStartOver() {
    setStep("details")
    setTripDetails(null)
    setTheme("COMPLETE_CIRCUIT")
    setItinerary(null)
    setError(null)
  }

  const currentIdx = STEPS.findIndex((s) => s.key === step)

  return (
    <div>
      {/* Progress steps */}
      <div className="flex items-center gap-2 mb-8 print:hidden">
        {STEPS.map((s, idx) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                idx < currentIdx
                  ? "bg-emerald-600 text-white"
                  : idx === currentIdx
                  ? "bg-emerald-600 text-white ring-4 ring-emerald-100"
                  : "bg-stone-200 text-stone-500"
              )}
            >
              {idx + 1}
            </div>
            <span
              className={cn(
                "text-sm font-medium hidden sm:block",
                idx === currentIdx ? "text-stone-900" : "text-stone-400"
              )}
            >
              {s.label}
            </span>
            {idx < STEPS.length - 1 && (
              <ChevronRight className="h-4 w-4 text-stone-300" />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      {step === "details" && (
        <TripDetailsForm
          defaultValues={tripDetails ?? undefined}
          onNext={handleDetailsNext}
        />
      )}

      {step === "theme" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
            <h2 className="font-semibold text-stone-900">Choose Your Travel Theme</h2>
            <p className="text-sm text-stone-500">
              Your theme shapes which destinations appear in your itinerary.
            </p>
            <ThemeSelector value={theme} onChange={setTheme} />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => setStep("details")}
              disabled={isPending}
            >
              Back
            </Button>
            <Button
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11"
              onClick={handleGenerate}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                "Generate My Itinerary"
              )}
            </Button>
          </div>
        </div>
      )}

      {step === "result" && itinerary && (
        <GeneratedItineraryView
          itinerary={itinerary}
          onStartOver={handleStartOver}
        />
      )}
    </div>
  )
}
