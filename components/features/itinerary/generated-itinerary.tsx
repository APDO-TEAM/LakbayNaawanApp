"use client"

import { useState, useTransition, useRef } from "react"
import Link from "next/link"
import {
  Save,
  Share2,
  RotateCcw,
  Check,
  Loader2,
  MapPin,
  Users,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Map,
  Navigation,
  Phone,
  AlertTriangle,
  Bus,
  UtensilsCrossed,
  ExternalLink,
  FileImage,
  FileText,
  Car,
  User,
  CreditCard,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ItineraryDayCard, DayTabs } from "./itinerary-day-card"
import { ItineraryMapPreview } from "./itinerary-map-preview"
import { THEMES } from "./theme-selector"
import type { GeneratedItinerary, GeneratedStop } from "@/lib/services/itinerary.service"
import { saveItineraryAction } from "@/app/(public)/itinerary/actions"
import { formatDate, formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

type ThemeItem = (typeof THEMES)[number]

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
  const [mapOpen, setMapOpen] = useState(false)
  const [selectedDay, setSelectedDay] = useState(1)
  const [savingImage, setSavingImage] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  const themeConfig = THEMES.find((t: ThemeItem) => t.value === itinerary.theme)

  // Group stops by day
  const stopsByDay: Record<number, GeneratedStop[]> = {}
  for (const stop of itinerary.stops) {
    if (!stopsByDay[stop.dayNumber]) stopsByDay[stop.dayNumber] = []
    stopsByDay[stop.dayNumber].push(stop)
  }

  const currentDayStops = stopsByDay[selectedDay] ?? []
  const totalDestinations = itinerary.stops.length
  const budgetPercent = itinerary.budget > 0
    ? Math.min(100, Math.round((itinerary.totalEstimatedCost / itinerary.budget) * 100))
    : 0
  const remaining = itinerary.budget - itinerary.totalEstimatedCost

  // Day budget estimate
  const dayBudget = itinerary.numberOfDays > 0
    ? Math.round(itinerary.totalEstimatedCost / itinerary.numberOfDays)
    : itinerary.totalEstimatedCost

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
    const el = printRef.current
    if (!el) return

    // Collect all stylesheets from the current page
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((l) => l.outerHTML)
      .join("\n")
    const styleBlocks = Array.from(document.querySelectorAll("style"))
      .map((s) => `<style>${s.innerHTML}</style>`)
      .join("\n")

    const content = el.innerHTML

    const printWindow = window.open("", "_blank", "width=900,height=700")
    if (!printWindow) return

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${exportFileName}</title>
  ${styleLinks}
  ${styleBlocks}
  <style>
    @page { margin: 1.2cm; size: A4 portrait; }
    body { background: white; font-family: sans-serif; padding: 0; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .print-hidden { display: none !important; }
    * { box-shadow: none !important; }
    .rounded-2xl, .rounded-xl { border-radius: 8px; }
  </style>
</head>
<body>
  <div class="p-6 space-y-6 max-w-2xl mx-auto">${content}</div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); window.close(); }, 500);
    };
  </script>
</body>
</html>`)
    printWindow.document.close()
  }

  async function handleSaveImage() {
    const el = printRef.current
    if (!el) return
    setSavingImage(true)
    try {
      const { default: html2canvas } = await import("html2canvas")
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#f8f8f8",
        logging: false,
        windowWidth: 800,
      })
      const link = document.createElement("a")
      link.download = `${exportFileName}.png`
      link.href = canvas.toDataURL("image/png")
      link.click()
    } catch {
      // fallback to print
      handlePrint()
    }
    setSavingImage(false)
  }

  const exportFileName = `Naawan-Itinerary-${itinerary.numberOfDays}Days-${itinerary.startDate ?? "trip"}`

  // Build Google Maps URL from stops
  function buildGoogleMapsUrl() {
    const stops = itinerary.stops.filter((s: GeneratedStop) => s.spot.lat !== 0 && s.spot.lng !== 0)
    if (stops.length === 0) return "https://maps.google.com"
    const waypoints = stops.slice(1, -1).map((s: GeneratedStop) => `${s.spot.lat},${s.spot.lng}`).join("|")
    const origin = `${stops[0].spot.lat},${stops[0].spot.lng}`
    const destination = `${stops[stops.length - 1].spot.lat},${stops[stops.length - 1].spot.lng}`
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ""}&travelmode=driving`
  }

  return (
    <div className="space-y-6" ref={printRef}>
      {/* Success banner */}
      <div className="print-hidden flex items-center gap-2 rounded-xl bg-green-50 border border-green-200 px-4 py-3">
        <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
        <p className="text-sm font-semibold text-green-800">✓ Itinerary Generated Successfully</p>
      </div>

      {/* Trip Summary */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-5 text-white">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-4 w-4 text-violet-200" />
            <p className="text-xs font-semibold text-violet-200 uppercase tracking-wide">AI-Generated Itinerary</p>
          </div>
          <h2 className="text-2xl font-bold">Your Naawan Adventure Plan</h2>
          {themeConfig && (
            <span className="inline-flex items-center gap-1.5 mt-2 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
              {themeConfig.label}
            </span>
          )}
        </div>

        <div className="p-6">
          <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-3">Trip Summary</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="flex items-start gap-2.5 rounded-xl bg-stone-50 border border-stone-100 p-3">
              <CalendarDays className="h-4 w-4 text-violet-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Duration</p>
                <p className="text-sm font-bold text-stone-900">{itinerary.numberOfDays} Day{itinerary.numberOfDays !== 1 ? "s" : ""}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-stone-50 border border-stone-100 p-3">
              <MapPin className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Destinations</p>
                <p className="text-sm font-bold text-stone-900">{totalDestinations} Stop{totalDestinations !== 1 ? "s" : ""}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-stone-50 border border-stone-100 p-3">
              <Users className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Travelers</p>
                <p className="text-sm font-bold text-stone-900">{itinerary.groupSize} Person{itinerary.groupSize !== 1 ? "s" : ""}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-stone-50 border border-stone-100 p-3">
              <Navigation className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Total Distance</p>
                <p className="text-sm font-bold text-stone-900">{itinerary.totalTripDistanceKm.toFixed(1)} km</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-stone-50 border border-stone-100 p-3">
              <MapPin className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Starting Point</p>
                <p className="text-sm font-bold text-stone-900 truncate max-w-[100px]">{itinerary.startingLocation}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl bg-violet-50 border border-violet-100 p-3">
              <CreditCard className="h-4 w-4 text-violet-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Total Cost</p>
                <p className="text-sm font-bold text-violet-700">{formatCurrency(itinerary.totalEstimatedCost)}</p>
              </div>
            </div>
          </div>

          {itinerary.startDate && (
            <p className="text-xs text-stone-500 mt-3 flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Starting {formatDate(itinerary.startDate)}
            </p>
          )}
        </div>
      </div>

      {/* Transportation Details */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <div className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl",
            itinerary.hasOwnVehicle ? "bg-emerald-100" : "bg-violet-100"
          )}>
            {itinerary.hasOwnVehicle ? (
              <Car className="h-5 w-5 text-emerald-600" />
            ) : (
              <User className="h-5 w-5 text-violet-600" />
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-stone-900">Transportation Details</h3>
            <p className="text-xs text-stone-500">
              {itinerary.hasOwnVehicle ? "Private vehicle" : itinerary.driverDetails ? "Local driver hired" : "No vehicle selected"}
            </p>
          </div>
        </div>

        {itinerary.hasOwnVehicle ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Car className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-stone-900">Private Vehicle</p>
                <p className="text-xs text-stone-500">Tourist's own vehicle — transport fees excluded</p>
              </div>
            </div>
            <span className="text-sm font-bold text-emerald-600 shrink-0">₱0</span>
          </div>
        ) : itinerary.driverDetails ? (
          <div className="rounded-xl border border-violet-100 bg-violet-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-violet-600 shrink-0" />
                <p className="text-sm font-bold text-stone-900">{itinerary.driverDetails.name}</p>
              </div>
              <span className="text-xs font-bold text-violet-700 bg-violet-100 rounded-full px-2.5 py-0.5">Local Driver</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {itinerary.driverDetails.phone && (
                <div className="flex items-center gap-1.5 text-stone-600">
                  <Phone className="h-3.5 w-3.5 text-violet-400" />
                  <span>{itinerary.driverDetails.phone}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-stone-600">
                <Bus className="h-3.5 w-3.5 text-violet-400" />
                <span>{itinerary.driverDetails.vehicleType}</span>
              </div>
              {itinerary.driverDetails.vehiclePlate && (
                <div className="flex items-center gap-1.5 text-stone-600">
                  <CreditCard className="h-3.5 w-3.5 text-violet-400" />
                  <span>Plate: {itinerary.driverDetails.vehiclePlate}</span>
                </div>
              )}
              {itinerary.driverDetails.passengerCapacity && (
                <div className="flex items-center gap-1.5 text-stone-600">
                  <Users className="h-3.5 w-3.5 text-violet-400" />
                  <span>Capacity: {itinerary.driverDetails.passengerCapacity} pax</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-violet-100 pt-3">
              <p className="text-xs text-stone-500">
                ₱{itinerary.driverDetails.feePerDay.toLocaleString()}/day × {itinerary.numberOfDays} day{itinerary.numberOfDays !== 1 ? "s" : ""}
              </p>
              <p className="text-sm font-bold text-violet-700">{formatCurrency(itinerary.totalDriverFee)}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-stone-50 border border-stone-100 p-4 text-center text-sm text-stone-500">
            No driver selected — transport fares estimated per stop
          </div>
        )}
      </div>

      {/* Day tabs */}
      {itinerary.numberOfDays > 1 && (
        <DayTabs
          totalDays={itinerary.numberOfDays}
          stopsByDay={stopsByDay}
          selectedDay={selectedDay}
          onSelect={setSelectedDay}
        />
      )}

      {/* Current day card */}
      <ItineraryDayCard
        dayNumber={selectedDay}
        totalDays={itinerary.numberOfDays}
        date={itinerary.startDate}
        stops={currentDayStops}
        startingLocation={itinerary.startingLocation}
        dayBudget={dayBudget}
        groupSize={itinerary.groupSize}
      />

      {/* Recommended Dining */}
      {itinerary.recommendedDining.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100">
              <UtensilsCrossed className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">Recommended Dining</h3>
              <p className="text-xs text-stone-500">Curated restaurants for authentic local cuisine</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            {itinerary.recommendedDining.map((d) => (
              <div key={d.meal} className="rounded-2xl border border-stone-100 overflow-hidden bg-stone-50">
                {/* Meal type tag */}
                <div className={cn(
                  "px-3 py-2 flex items-center justify-between",
                  d.meal === "Breakfast" ? "bg-amber-50 border-b border-amber-100" :
                  d.meal === "Lunch" ? "bg-orange-50 border-b border-orange-100" :
                  "bg-violet-50 border-b border-violet-100"
                )}>
                  <span className={cn(
                    "text-xs font-bold rounded-full px-2 py-0.5",
                    d.meal === "Breakfast" ? "bg-amber-200 text-amber-800" :
                    d.meal === "Lunch" ? "bg-orange-200 text-orange-800" :
                    "bg-violet-200 text-violet-800"
                  )}>{d.meal}</span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className="text-amber-400 text-[10px]">★</span>
                    ))}
                  </div>
                </div>

                {/* Image placeholder */}
                <div className="h-20 bg-gradient-to-br from-stone-100 to-stone-200 flex items-center justify-center">
                  <UtensilsCrossed className="h-8 w-8 text-stone-300" />
                </div>

                <div className="p-3">
                  <p className="font-bold text-stone-900 text-sm leading-tight">{d.name}</p>
                  <p className="text-xs text-stone-500 mb-1">{d.cuisine}</p>
                  <p className="text-xs text-stone-600 leading-relaxed mb-3">{d.description}</p>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-stone-500">
                      <span>Best Time</span>
                      <span className="font-semibold text-stone-700">{d.bestTime}</span>
                    </div>
                    <div className="flex items-center justify-between text-stone-500">
                      <span>Price Range</span>
                      <span className="font-semibold text-stone-700">{d.priceRange}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-stone-100 pt-1.5">
                      <span className="text-stone-500">Est. Cost</span>
                      <span className="font-bold text-orange-600">{formatCurrency(d.estimatedCost)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Daily meal budget total */}
          <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-stone-800">
                Daily Meal Budget ({itinerary.groupSize} {itinerary.groupSize === 1 ? "person" : "people"})
              </p>
              <p className="text-xs text-stone-500">Breakfast, lunch &amp; dinner included</p>
            </div>
            <p className="font-bold text-amber-700 text-lg">
              {formatCurrency(itinerary.recommendedDining.reduce((s, d) => s + d.estimatedCost, 0))}
            </p>
          </div>
        </div>
      )}

      {/* Final Cost Breakdown */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-100">
            <ShieldCheck className="h-5 w-5 text-green-600" />
          </div>
          <h3 className="text-base font-bold text-stone-900">Final Cost Breakdown</h3>
        </div>

        {/* Budget progress */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-stone-600">{budgetPercent}% of budget used</span>
            <span className={cn("font-semibold", remaining >= 0 ? "text-green-600" : "text-red-600")}>
              {remaining >= 0 ? "Under budget" : "Over budget"}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", remaining >= 0 ? "bg-green-500" : "bg-red-500")}
              style={{ width: `${budgetPercent}%` }}
            />
          </div>
        </div>

        {/* A/B/C Breakdown */}
        <div className="space-y-2 mb-5">
          {/* A. Entrance Fees */}
          <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
            <div className="flex items-center justify-between text-sm mb-2">
              <div className="flex items-center gap-2 font-semibold text-stone-700">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold">A</span>
                Entrance Fees
              </div>
              <span className="font-bold text-orange-600">{formatCurrency(itinerary.totalEntranceCost)}</span>
            </div>
            <div className="space-y-1 pl-7">
              {itinerary.stops.slice(0, 5).map((s) => (
                <div key={s.spot.id} className="flex items-center justify-between text-xs text-stone-500">
                  <span className="truncate mr-2">{s.spot.name}</span>
                  <span className="font-medium shrink-0">
                    {s.entranceCost === 0 ? "Free" : formatCurrency(s.entranceCost)}
                  </span>
                </div>
              ))}
              {itinerary.stops.length > 5 && (
                <p className="text-xs text-stone-400">+{itinerary.stops.length - 5} more destinations</p>
              )}
            </div>
          </div>

          {/* B. Transportation */}
          <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
            <div className="flex items-center justify-between text-sm mb-2">
              <div className="flex items-center gap-2 font-semibold text-stone-700">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">B</span>
                Transportation
              </div>
              <span className="font-bold text-blue-600">
                {itinerary.hasOwnVehicle ? "₱0" : formatCurrency(itinerary.totalDriverFee > 0 ? itinerary.totalDriverFee : itinerary.totalTransportCost)}
              </span>
            </div>
            <div className="pl-7 text-xs text-stone-500 space-y-1">
              {itinerary.hasOwnVehicle ? (
                <p>Private vehicle — no transport fees</p>
              ) : itinerary.driverDetails ? (
                <>
                  <div className="flex justify-between">
                    <span>Driver: {itinerary.driverDetails.name} ({itinerary.driverDetails.vehicleType})</span>
                  </div>
                  <div className="flex justify-between">
                    <span>₱{itinerary.driverDetails.feePerDay.toLocaleString()}/day × {itinerary.numberOfDays} days</span>
                    <span className="font-medium">{formatCurrency(itinerary.totalDriverFee)}</span>
                  </div>
                </>
              ) : (
                <p>Estimated transport fares per stop</p>
              )}
            </div>
          </div>

          {/* C. Other */}
          {(itinerary.totalMealCost > 0 || itinerary.totalCottageOrRoomCost > 0) && (
            <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
              <div className="flex items-center justify-between text-sm mb-2">
                <div className="flex items-center gap-2 font-semibold text-stone-700">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">C</span>
                  Other
                </div>
                <span className="font-bold text-amber-600">
                  {formatCurrency(itinerary.totalMealCost + itinerary.totalCottageOrRoomCost)}
                </span>
              </div>
              <div className="pl-7 space-y-1 text-xs text-stone-500">
                {itinerary.totalMealCost > 0 && (
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1"><UtensilsCrossed className="h-3 w-3" /> Food &amp; Meals</span>
                    <span className="font-medium">{formatCurrency(itinerary.totalMealCost)}</span>
                  </div>
                )}
                {itinerary.totalCottageOrRoomCost > 0 && (
                  <div className="flex justify-between">
                    <span>Cottage / Room Rates</span>
                    <span className="font-medium">{formatCurrency(itinerary.totalCottageOrRoomCost)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Grand Total */}
        <div className={cn(
          "rounded-xl border-2 px-4 py-4 flex items-center justify-between",
          remaining >= 0 ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"
        )}>
          <div>
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">Grand Total</p>
            <p className={cn("text-2xl font-extrabold mt-0.5", remaining >= 0 ? "text-green-700" : "text-red-700")}>
              {formatCurrency(itinerary.totalEstimatedCost)}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              Budget: {formatCurrency(itinerary.budget)} · {remaining >= 0 ? `₱${Math.abs(remaining).toLocaleString()} to spare` : `₱${Math.abs(remaining).toLocaleString()} over`}
            </p>
          </div>
          <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", remaining >= 0 ? "bg-green-100" : "bg-red-100")}>
            {remaining >= 0 ? (
              <CheckCircle2 className="h-6 w-6 text-green-600" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-red-600" />
            )}
          </div>
        </div>
      </div>

      {/* Generation notes */}
      {itinerary.generationNotes.length > 0 && (
        <div className="bg-sky-50 rounded-2xl border border-sky-200 p-4">
          <p className="text-sm font-semibold text-sky-800 mb-2">Itinerary Notes</p>
          <ul className="space-y-1">
            {itinerary.generationNotes.map((note: string, i: number) => (
              <li key={i} className="text-xs text-sky-700">{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Bottom action buttons */}
      <div className="flex flex-wrap gap-3 pt-2 print-hidden">
        <Button
          variant="outline"
          className="rounded-xl"
          onClick={onStartOver}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Generate New Plan
        </Button>

        <Button
          className="rounded-xl bg-green-800 hover:bg-green-900 text-white"
          onClick={() => setMapOpen(true)}
        >
          <Map className="mr-2 h-4 w-4" />
          ✦ View Interactive Map
        </Button>

        {saved ? (
          <>
            <Button
              onClick={handleCopyLink}
              className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white"
            >
              {copied ? (
                <><Check className="mr-2 h-4 w-4" />Copied!</>
              ) : (
                <><Share2 className="mr-2 h-4 w-4" />Copy Share Link</>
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
            className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white"
          >
            <Save className="mr-2 h-4 w-4" />
            Save Itinerary
          </Button>
        )}

        <Button variant="outline" className="rounded-xl" onClick={handlePrint}>
          Print / Share
        </Button>
      </div>

      {/* Export section */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 print-hidden">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100">
            <FileText className="h-4 w-4 text-stone-600" />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-900">Export Your Itinerary</p>
            <p className="text-xs text-stone-500">Download for offline access or share with friends</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          <Button
            size="sm"
            className="rounded-xl bg-red-600 hover:bg-red-700 text-white flex-1"
            onClick={handlePrint}
          >
            <FileText className="mr-1.5 h-4 w-4" />
            Save as PDF
          </Button>
          <Button
            size="sm"
            className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white flex-1"
            onClick={handleSaveImage}
            disabled={savingImage}
          >
            {savingImage ? (
              <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" />Saving…</>
            ) : (
              <><FileImage className="mr-1.5 h-4 w-4" />Save as Image</>
            )}
          </Button>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-50 border border-stone-100 px-3 py-2">
          <p className="text-xs text-stone-500 font-mono truncate">{exportFileName}</p>
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 ml-2 shrink-0">Ready</span>
        </div>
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
                className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white"
                onClick={handleSave}
                disabled={isPending || !itineraryName.trim()}
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Interactive Map Modal */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="px-4 pt-4 pb-3 border-b border-stone-100 shrink-0">
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Map className="h-4 w-4 text-violet-600" />
              Day {selectedDay} Route · {currentDayStops.length} stop{currentDayStops.length !== 1 ? "s" : ""}
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1">
            {/* Leaflet map */}
            <ItineraryMapPreview
              stops={currentDayStops.map((s: GeneratedStop, i: number) => ({
                name: s.spot.name,
                lat: s.spot.lat,
                lng: s.spot.lng,
                order: i + 1,
                dayNumber: s.dayNumber,
                color: s.spot.category?.color ?? "#7c3aed",
              }))}
              className="h-48 rounded-none"
            />

            {/* Compact stop list */}
            <div className="px-4 py-3 space-y-2">
              {/* Starting point */}
              <div className="flex items-center gap-2 text-xs text-stone-500 py-1">
                <div className="h-5 w-5 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <MapPin className="h-3 w-3 text-blue-600" />
                </div>
                <span className="font-semibold text-stone-700">{itinerary.startingLocation}</span>
                <span className="ml-auto text-stone-400">Start</span>
              </div>

              {currentDayStops.map((stop: GeneratedStop, idx: number) => (
                <div key={stop.spot.id} className="flex items-center gap-2">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white text-[10px] font-bold">
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-stone-900 truncate">{stop.spot.name}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-stone-500 shrink-0">
                    {idx > 0 && stop.distanceFromPreviousKm != null && (
                      <span className="text-blue-600 font-medium">{stop.distanceFromPreviousKm.toFixed(1)}km</span>
                    )}
                    <span className="text-stone-600 font-semibold">{formatCurrency(stop.entranceCost + (idx > 0 ? stop.transportCostFromPrevious : 0))}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary strip */}
            <div className="grid grid-cols-3 border-t border-stone-100 divide-x divide-stone-100">
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Distance</p>
                <p className="text-sm font-bold text-stone-900">
                  {currentDayStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0).toFixed(1)} km
                </p>
              </div>
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Travel</p>
                <p className="text-sm font-bold text-stone-900">~{currentDayStops.length * 15} min</p>
              </div>
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Cost</p>
                <p className="text-sm font-bold text-violet-700">
                  {formatCurrency(currentDayStops.reduce((sum, s) => sum + s.entranceCost + s.transportCostFromPrevious, 0))}
                </p>
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="shrink-0 border-t border-stone-100 p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" className="rounded-xl text-orange-700 border-orange-200 hover:bg-orange-50 text-xs">
                <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
                Safety
              </Button>
              <Button variant="outline" size="sm" className="rounded-xl text-green-700 border-green-200 hover:bg-green-50 text-xs">
                <Phone className="mr-1.5 h-3.5 w-3.5" />
                Emergency
              </Button>
            </div>
            <Button asChild className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white h-10 text-sm font-semibold">
              <a href={buildGoogleMapsUrl()} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open in Google Maps
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
