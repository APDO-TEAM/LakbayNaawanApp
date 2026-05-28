"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import {
  Save,
  Printer,
  Share2,
  RotateCcw,
  Check,
  Loader2,
  MapPin,
  Users,
  CalendarDays,
  Info,
  ExternalLink,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ItineraryDayCard } from "./itinerary-day-card"
import { CostBreakdownCard } from "./cost-breakdown-card"
import { BudgetHealthIndicator } from "./budget-health-indicator"
import { ItineraryMapPreview } from "./itinerary-map-preview"
import { THEMES } from "./theme-selector"

type ThemeItem = (typeof THEMES)[number]
import type { GeneratedItinerary, GeneratedStop } from "@/lib/services/itinerary.service"
import { saveItineraryAction } from "@/app/(public)/itinerary/actions"
import { formatDate, formatCurrency } from "@/lib/utils/format"

interface GeneratedItineraryViewProps {
  itinerary: GeneratedItinerary
  onStartOver: () => void
}

export function GeneratedItineraryView({
  itinerary,
  onStartOver,
}: GeneratedItineraryViewProps) {
  const [isPending, startTransition] = useTransition()
  const [saveOpen, setSaveOpen] = useState(false)
  const [itineraryName, setItineraryName] = useState("My Naawan Trip")
  const [saved, setSaved] = useState<{ id: string; shareToken: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const themeConfig = THEMES.find((t: ThemeItem) => t.value === itinerary.theme)

  // Group stops by day
  const stopsByDay: Record<number, GeneratedStop[]> = {}
  for (const stop of itinerary.stops) {
    if (!stopsByDay[stop.dayNumber]) stopsByDay[stop.dayNumber] = []
    stopsByDay[stop.dayNumber].push(stop)
  }

  // Map stops
  const mapStops = itinerary.stops.map((s: GeneratedStop) => ({
    name: s.spot.name,
    lat: s.spot.lat,
    lng: s.spot.lng,
    order: (s.dayNumber - 1) * 10 + s.order,
    dayNumber: s.dayNumber,
    color: s.spot.category?.color ?? "#059669",
  }))

  function handleSave() {
    setSaveError(null)
    startTransition(async () => {
      const payload = {
        name: itineraryName,
        tripDetails: {
          startDate: itinerary.startDate,
          startingLocation: itinerary.startingLocation,
          numberOfDays: itinerary.numberOfDays,
          groupSize: itinerary.groupSize,
          budget: itinerary.budget,
          includeMeals: itinerary.totalMealCost > 0,
          pace: "BALANCED" as const,
        },
        theme: itinerary.theme,
        stops: itinerary.stops.map((s: GeneratedStop) => ({
          spotId: s.spot.id,
          dayNumber: s.dayNumber,
          order: s.order,
          estimatedArrivalTime: s.estimatedArrivalTime,
          estimatedDurationMinutes: s.estimatedDurationMinutes,
          entranceCost: s.entranceCost,
          transportCostFromPrevious: s.transportCostFromPrevious,
          distanceFromPreviousKm: s.distanceFromPreviousKm ?? undefined,
          notes: s.notes ?? undefined,
        })),
        totalEntranceCost: itinerary.totalEntranceCost,
        totalTransportCost: itinerary.totalTransportCost,
        totalMealCost: itinerary.totalMealCost,
        totalEstimatedCost: itinerary.totalEstimatedCost,
        budgetStatus: itinerary.budgetStatus,
        generationNotes:
          itinerary.generationNotes.length > 0
            ? itinerary.generationNotes.join(" | ")
            : undefined,
      }

      const result = await saveItineraryAction(payload)
      if (!result.success) {
        setSaveError(result.error)
        return
      }
      setSaved(result.data)
      setSaveOpen(false)
    })
  }

  function handleCopyLink() {
    if (!saved) return
    const url = `${window.location.origin}/itinerary/${saved.shareToken}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  function handlePrint() {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-emerald-950 rounded-2xl p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            {themeConfig && (
              <Badge
                className="mb-3 rounded-full text-xs border-0"
                style={{ backgroundColor: themeConfig.color + "33", color: themeConfig.color === "#059669" ? "#6EE7B7" : themeConfig.color }}
              >
                {themeConfig.label}
              </Badge>
            )}
            <h2 className="text-2xl font-bold leading-tight">Your Naawan Itinerary</h2>
            <div className="flex flex-wrap gap-4 mt-3 text-emerald-300 text-sm">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatDate(itinerary.startDate)} · {itinerary.numberOfDays} day{itinerary.numberOfDays !== 1 ? "s" : ""}
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-4 w-4" />
                {itinerary.groupSize} person{itinerary.groupSize !== 1 ? "s" : ""}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {itinerary.startingLocation}
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-emerald-400 text-sm">Total Estimated</p>
            <p className="text-3xl font-bold">{formatCurrency(itinerary.totalEstimatedCost)}</p>
            <p className="text-xs text-emerald-400 mt-1">of {formatCurrency(itinerary.budget)} budget</p>
          </div>
        </div>
      </div>

      {/* Budget health */}
      <BudgetHealthIndicator
        budget={itinerary.budget}
        estimated={itinerary.totalEstimatedCost}
        status={itinerary.budgetStatus}
      />

      {/* Generation notes */}
      {itinerary.generationNotes.length > 0 && (
        <div className="bg-sky-50 rounded-2xl border border-sky-200 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Info className="h-4 w-4 text-sky-600" />
            <p className="text-sm font-semibold text-sky-800">Itinerary Notes</p>
          </div>
          <ul className="space-y-1">
            {itinerary.generationNotes.map((note: string, i: number) => (
              <li key={i} className="text-xs text-sky-700">{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main content: itinerary + sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Day-by-day itinerary */}
        <div className="lg:col-span-2 space-y-8">
          {Object.entries(stopsByDay)
            .sort(([a]: [string, GeneratedStop[]], [b]: [string, GeneratedStop[]]) => Number(a) - Number(b))
            .map(([dayNum, stops]: [string, GeneratedStop[]]) => (
              <ItineraryDayCard
                key={dayNum}
                dayNumber={Number(dayNum)}
                date={itinerary.startDate}
                stops={stops}
              />
            ))}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <CostBreakdownCard
            totalEntranceCost={itinerary.totalEntranceCost}
            totalTransportCost={itinerary.totalTransportCost}
            totalMealCost={itinerary.totalMealCost}
            totalEstimatedCost={itinerary.totalEstimatedCost}
            budget={itinerary.budget}
            budgetStatus={itinerary.budgetStatus}
            groupSize={itinerary.groupSize}
          />

          {/* Map preview */}
          {mapStops.length > 0 && (
            <ItineraryMapPreview stops={mapStops} className="h-56" />
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap gap-3 pt-2 print:hidden">
        {saved ? (
          <>
            <Button
              onClick={handleCopyLink}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {copied ? (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Copied!
                </>
              ) : (
                <>
                  <Share2 className="mr-2 h-4 w-4" />
                  Copy Share Link
                </>
              )}
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link href={`/itinerary/${saved.shareToken}`} target="_blank">
                <ExternalLink className="mr-2 h-4 w-4" />
                View Saved
              </Link>
            </Button>
          </>
        ) : (
          <Button
            onClick={() => setSaveOpen(true)}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Save className="mr-2 h-4 w-4" />
            Save Itinerary
          </Button>
        )}

        <Button variant="outline" className="rounded-xl" onClick={handlePrint}>
          <Printer className="mr-2 h-4 w-4" />
          Print
        </Button>

        <Button variant="outline" className="rounded-xl" onClick={onStartOver}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Start Over
        </Button>
      </div>

      {/* Save dialog */}
      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save Your Itinerary</DialogTitle>
          </DialogHeader>
          {saveError && <p className="text-sm text-red-600">{saveError}</p>}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="itin-name">Itinerary Name</Label>
              <Input
                id="itin-name"
                value={itineraryName}
                onChange={(e) => setItineraryName(e.target.value)}
                placeholder="My Naawan Trip"
              />
            </div>
            <p className="text-xs text-stone-500">
              A shareable link will be created. No login required.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={() => setSaveOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleSave}
                disabled={isPending || !itineraryName.trim()}
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
