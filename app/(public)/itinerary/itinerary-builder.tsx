"use client"

import { useState, useTransition } from "react"
import { Loader2, CheckCircle2, MapPin, ClipboardList } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TripDetailsForm } from "@/components/features/itinerary/trip-details-form"
import { ThemeSelector, type ThemeValue } from "@/components/features/itinerary/theme-selector"
import { GeneratedItineraryView } from "@/components/features/itinerary/generated-itinerary"
import { generateItineraryAction } from "./actions"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import { cn } from "@/lib/utils"

type Step = "details" | "theme" | "result"

const STEPS: { key: Step; label: string; desc: string }[] = [
  { key: "details", label: "Trip Details", desc: "When, where & how many" },
  { key: "theme", label: "Travel Theme", desc: "Select your interests" },
  { key: "result", label: "Your Itinerary", desc: "Ready to explore" },
]

interface ItineraryBuilderProps {
  circuitId?: string
  circuitTheme?: ThemeValue
}

export function ItineraryBuilder({ circuitId, circuitTheme }: ItineraryBuilderProps = {}) {
  const [step, setStep] = useState<Step>("details")
  const [tripDetails, setTripDetails] = useState<TripDetailsInput | null>(null)
  const [theme, setTheme] = useState<ThemeValue>(circuitTheme ?? "COMPLETE_CIRCUIT")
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
      const result = await generateItineraryAction({ ...tripDetails, theme, circuitId })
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

  const currentIdx = STEPS.findIndex((s: { key: Step; label: string; desc: string }) => s.key === step)

  return (
    <div className="space-y-8">
      {/* Stepper */}
      {step !== "result" && (
        <div className="print:hidden">
          {/* Progress bar */}
          <div className="relative mb-6">
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-stone-200 mx-10" />
            <div
              className="absolute top-5 left-0 h-0.5 bg-emerald-500 mx-10 transition-all duration-500"
              style={{ width: `${(currentIdx / (STEPS.length - 1)) * 100}%` }}
            />
            <div className="relative flex justify-between">
              {STEPS.map((s: { key: Step; label: string; desc: string }, idx: number) => {
                const done = idx < currentIdx
                const active = idx === currentIdx
                return (
                  <div key={s.key} className="flex flex-col items-center gap-2 flex-1">
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full border-2 bg-white transition-all duration-300 z-10",
                        done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : active
                          ? "border-emerald-500 text-emerald-600 ring-4 ring-emerald-100"
                          : "border-stone-300 text-stone-400"
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <span className="text-sm font-bold">{idx + 1}</span>
                      )}
                    </div>
                    <div className="text-center hidden sm:block">
                      <p className={cn("text-sm font-semibold", active ? "text-stone-900" : done ? "text-emerald-600" : "text-stone-400")}>
                        {s.label}
                      </p>
                      <p className="text-xs text-stone-400">{s.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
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

      {step === "theme" && (
        <div className="space-y-6">
          {/* Theme card */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                  <ClipboardList className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Choose Your Travel Theme</h2>
                  <p className="text-sm text-emerald-100">Your theme shapes which destinations appear in your itinerary</p>
                </div>
              </div>
            </div>
            <div className="p-6">
              <ThemeSelector value={theme} onChange={setTheme} />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3">
              <MapPin className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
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
              Back
            </Button>
            <Button
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base font-semibold"
              onClick={handleGenerate}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Building your itinerary…
                </>
              ) : (
                <>
                  <ClipboardList className="mr-2 h-5 w-5" />
                  Generate My Itinerary
                </>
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
