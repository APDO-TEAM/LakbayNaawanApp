"use client"

import { useState, useTransition, useRef } from "react"
import Link from "next/link"
import {
  Save, Share2, RotateCcw, Check, Loader2, MapPin, Users,
  CalendarDays, Sparkles, CheckCircle2, Map, Navigation,
  AlertTriangle, Bus, UtensilsCrossed, ExternalLink,
  FileImage, FileText, Car, CreditCard, Download,
  Printer, Info, Home, Plus, X, Ticket,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ItineraryDayCard, DayTabs } from "./itinerary-day-card"
import type { CottageState, EditState } from "./itinerary-day-card"
import { ItineraryMapPreview } from "./itinerary-map-preview"
import { AddStopDialog } from "./add-stop-dialog"
import { THEMES } from "./theme-selector"
import type { GeneratedItinerary, GeneratedStop, CottageOption } from "@/lib/services/itinerary.service"
import type { BudgetStatus } from "@prisma/client"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"
import { saveItineraryAction, recalculateItineraryAction } from "@/app/(public)/itinerary/actions"
import { formatDate, formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

type ThemeItem = (typeof THEMES)[number]

interface GeneratedItineraryViewProps {
  itinerary: GeneratedItinerary
  tripDetails: TripDetailsInput
  onStartOver: () => void
}

function formatTravelTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h} hr${h !== 1 ? "s" : ""} ${m} min` : `${h} hr${h !== 1 ? "s" : ""}`
}

export function GeneratedItineraryView({
  itinerary: initialItinerary,
  tripDetails,
  onStartOver,
}: GeneratedItineraryViewProps) {
  const [isPending, startTransition] = useTransition()
  const [itinerary, setItinerary] = useState(initialItinerary)
  const [isRecalculating, startRecalculate] = useTransition()
  const [recalcError, setRecalcError] = useState<string | null>(null)
  const [addStopDay, setAddStopDay] = useState<number | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [itineraryName, setItineraryName] = useState("My Naawan Trip")
  const [saved, setSaved] = useState<{ id: string; shareToken: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [selectedDay, setSelectedDay] = useState(1)
  const [savingImage, setSavingImage] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  // Builds the current on-screen arrangement and asks the server to re-price
  // and re-time it — used after every add/remove/reorder so route distance,
  // transport fares, arrival times, and the budget total all stay accurate
  // for the tourist's edited sequence rather than the originally generated one.
  function recalculate(nextStops: { spotId: string; dayNumber: number; order: number }[]) {
    setRecalcError(null)
    startRecalculate(async () => {
      const result = await recalculateItineraryAction({
        tripDetails: { ...tripDetails, budget: budgetOverride, theme: itinerary.theme },
        arrangement: nextStops,
      })
      if (!result.success) {
        setRecalcError(result.error)
        return
      }
      setItinerary(result.data)
    })
  }

  function currentArrangement() {
    return itinerary.stops.map((s) => ({ spotId: s.spot.id, dayNumber: s.dayNumber, order: s.order }))
  }

  function handleRemoveStop(spotId: string) {
    recalculate(currentArrangement().filter((s) => s.spotId !== spotId))
  }

  function handleMoveStop(spotId: string, direction: -1 | 1) {
    const dayStops = itinerary.stops.filter((s) => s.spot.id === spotId)
    if (dayStops.length === 0) return
    const dayNumber = dayStops[0].dayNumber
    const sameDay = [...itinerary.stops.filter((s) => s.dayNumber === dayNumber)].sort((a, b) => a.order - b.order)
    const idx = sameDay.findIndex((s) => s.spot.id === spotId)
    const targetIdx = idx + direction
    if (targetIdx < 0 || targetIdx >= sameDay.length) return
    ;[sameDay[idx], sameDay[targetIdx]] = [sameDay[targetIdx], sameDay[idx]]

    const arrangement = currentArrangement()
    const reordered = arrangement.filter((s) => s.dayNumber !== dayNumber)
    sameDay.forEach((s, i) => reordered.push({ spotId: s.spot.id, dayNumber, order: i + 1 }))
    recalculate(reordered)
  }

  function handleAddStop(spotId: string) {
    const day = addStopDay ?? selectedDay
    const existingDayCount = itinerary.stops.filter((s) => s.dayNumber === day).length
    const arrangement = [
      ...currentArrangement(),
      { spotId, dayNumber: day, order: existingDayCount + 1 },
    ]
    setAddStopDay(null)
    recalculate(arrangement)
  }

  const editState: EditState = {
    onRemoveStop: handleRemoveStop,
    onMoveStop: handleMoveStop,
    onAddStopClick: (day) => setAddStopDay(day),
    isRecalculating,
  }

  // Cottage rental state
  const [selectedCottages, setSelectedCottages] = useState<Record<string, CottageOption>>({})
  const [cottageModalSpotId, setCottageModalSpotId] = useState<string | null>(null)
  const [pendingCottageChoice, setPendingCottageChoice] = useState<string | null>(null)
  const [lastCottageSpotId, setLastCottageSpotId] = useState<string | null>(null)

  // Budget adjustment — the tourist's daily budget never changes on its own;
  // it only moves when they explicitly confirm a new amount in the dialog
  // below, so the "over budget" state after picking a cottage is always
  // visible and actionable, never silently absorbed.
  const [budgetOverride, setBudgetOverride] = useState(itinerary.budget)
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false)
  const [budgetDraft, setBudgetDraft] = useState(String(itinerary.budget))

  const cottageModalStop = itinerary.stops.find((s) => s.spot.id === cottageModalSpotId)
  // Only count cottage selections for stops still in the itinerary — a stop
  // removed via editing takes its cottage choice with it.
  const currentStopIds = new Set(itinerary.stops.map((s) => s.spot.id))
  const cottageTotal = Object.entries(selectedCottages)
    .filter(([spotId]) => currentStopIds.has(spotId))
    .reduce((sum, [, c]) => sum + c.ratePerDay * itinerary.numberOfDays, 0)
  const anyCottageAvailable = itinerary.stops.some((s) => s.availableCottages.length > 0)

  function openCottageModal(spotId: string) {
    setPendingCottageChoice(selectedCottages[spotId]?.id ?? null)
    setCottageModalSpotId(spotId)
  }
  function confirmCottage() {
    if (!cottageModalSpotId || !cottageModalStop) return
    const chosen = cottageModalStop.availableCottages.find((c) => c.id === pendingCottageChoice)
    if (chosen) {
      setSelectedCottages((prev) => ({ ...prev, [cottageModalSpotId]: chosen }))
      setLastCottageSpotId(cottageModalSpotId)
    }
    setCottageModalSpotId(null)
  }
  function removeCottage(spotId: string) {
    setSelectedCottages((prev) => { const n = { ...prev }; delete n[spotId]; return n })
  }

  function openBudgetDialog() {
    setBudgetDraft(String(budgetOverride))
    setBudgetDialogOpen(true)
  }
  function bumpBudgetDraft(amount: number) {
    setBudgetDraft((prev) => String((Number(prev) || 0) + amount))
  }
  function applyBudgetIncrease() {
    const parsed = Number(budgetDraft)
    if (!Number.isFinite(parsed) || parsed <= 0) return
    setBudgetOverride(parsed)
    setBudgetDialogOpen(false)
  }
  function chooseAnotherCottage() {
    const targetSpotId = lastCottageSpotId ?? Object.keys(selectedCottages)[0]
    if (targetSpotId) openCottageModal(targetSpotId)
  }

  const cottageState: CottageState = {
    includeCottage: itinerary.includeCottage,
    selectedCottages,
    onAddCottage: openCottageModal,
    onRemoveCottage: removeCottage,
  }

  const themeConfig = THEMES.find((t: ThemeItem) => t.value === itinerary.theme)

  // Group stops by day
  const stopsByDay: Record<number, GeneratedStop[]> = {}
  for (const stop of itinerary.stops) {
    if (!stopsByDay[stop.dayNumber]) stopsByDay[stop.dayNumber] = []
    stopsByDay[stop.dayNumber].push(stop)
  }

  // Group dining recommendations by day
  const diningByDay: Record<number, typeof itinerary.recommendedDining> = {}
  for (const d of itinerary.recommendedDining) {
    if (!diningByDay[d.dayNumber]) diningByDay[d.dayNumber] = []
    diningByDay[d.dayNumber].push(d)
  }

  // Group activity recommendations by day
  const activitiesByDay: Record<number, typeof itinerary.recommendedActivities> = {}
  for (const a of itinerary.recommendedActivities) {
    if (!activitiesByDay[a.dayNumber]) activitiesByDay[a.dayNumber] = []
    activitiesByDay[a.dayNumber].push(a)
  }

  const totalDestinations = itinerary.stops.length
  const totalTravelMinutes = itinerary.stops.reduce((sum, s) => {
    const km = s.distanceFromPreviousKm
    return sum + (km ? Math.max(10, Math.round(km * 4)) : 15)
  }, 0)

  const uiGrandTotal = itinerary.totalEstimatedCost + itinerary.otherExpenses.total + cottageTotal
  const remaining = budgetOverride - uiGrandTotal
  const budgetPercent = budgetOverride > 0
    ? Math.min(100, Math.round((uiGrandTotal / budgetOverride) * 100))
    : 0
  const budgetWasIncreased = budgetOverride !== itinerary.budget

  function handleSave() {
    setSaveError(null)
    startTransition(async () => {
      // Recompute the final total/status including the cottage the tourist picked
      // after generation — the itinerary object's own totalEstimatedCost/budgetStatus
      // are snapshotted at generation time, before cottage selection, so saving those
      // as-is would silently understate the total and could show "Within Budget"
      // even when the cottage pushes the trip over.
      const finalTotal = uiGrandTotal
      const finalBudgetRatio = budgetOverride > 0 ? finalTotal / budgetOverride : 0
      const finalBudgetStatus: BudgetStatus =
        finalBudgetRatio > 1 ? "OVER_BUDGET" : finalBudgetRatio > 0.85 ? "NEAR_LIMIT" : "WITHIN_BUDGET"

      const payload = {
        name: itineraryName,
        tripDetails: {
          startDate: itinerary.startDate,
          startingLocation: itinerary.startingLocation,
          numberOfDays: itinerary.numberOfDays,
          adultCount: itinerary.adultCount,
          childCount: itinerary.childCount,
          seniorCount: itinerary.seniorCount,
          budget: budgetOverride,
          includeMeals: itinerary.recommendedDining.length > 0,
          pace: itinerary.pace,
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
        totalActivityCost: itinerary.totalActivityCost,
        totalMealCost: itinerary.totalMealCost,
        totalAccommodationCost: itinerary.totalAccommodationCost,
        totalEstimatedCost: finalTotal,
        budgetStatus: finalBudgetStatus,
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

  const exportFileName = `Naawan-Itinerary-${itinerary.numberOfDays}Days-${itinerary.startDate ?? "trip"}`

  function handlePrint() {
    const el = printRef.current
    if (!el) return
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) => l.outerHTML).join("\n")
    const styleBlocks = Array.from(document.querySelectorAll("style")).map((s) => `<style>${s.innerHTML}</style>`).join("\n")
    const printWindow = window.open("", "_blank", "width=900,height=700")
    if (!printWindow) return
    printWindow.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8" /><title>${exportFileName}</title>${styleLinks}${styleBlocks}<style>@page{margin:1.2cm;size:A4 portrait}body{background:white;font-family:sans-serif;padding:0;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.print-hidden{display:none!important}*{box-shadow:none!important}</style></head><body><div class="p-6 space-y-6 max-w-2xl mx-auto">${el.innerHTML}</div><script>window.onload=function(){setTimeout(function(){window.print();window.close();},500)};<\/script></body></html>`)
    printWindow.document.close()
  }

  async function handleDownload(format: "png" | "jpg" | "pdf") {
    const el = printRef.current
    if (!el) return
    setSavingImage(true)
    try {
      // html2canvas-pro (not the plain html2canvas package) — the original library
      // can't parse the oklch()/lab() color functions Tailwind CSS v4 emits by
      // default, and throws on every capture attempt against this app's styles.
      const { default: html2canvas } = await import("html2canvas-pro")
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: "#f8f8f8", logging: false, windowWidth: 800 })

      if (format === "pdf") {
        const { default: jsPDF } = await import("jspdf")
        const imgData = canvas.toDataURL("image/jpeg", 0.92)
        const pageWidthMm = 210 // A4 portrait
        const imgHeightMm = (canvas.height * pageWidthMm) / canvas.width
        const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
        let heightLeftMm = imgHeightMm
        let positionMm = 0
        doc.addImage(imgData, "JPEG", 0, positionMm, pageWidthMm, imgHeightMm)
        heightLeftMm -= 297 // A4 page height in mm
        while (heightLeftMm > 0) {
          positionMm = heightLeftMm - imgHeightMm
          doc.addPage()
          doc.addImage(imgData, "JPEG", 0, positionMm, pageWidthMm, imgHeightMm)
          heightLeftMm -= 297
        }
        doc.save(`${exportFileName}.pdf`)
      } else {
        const link = document.createElement("a")
        link.download = `${exportFileName}.${format}`
        link.href = format === "jpg"
          ? canvas.toDataURL("image/jpeg", 0.92)
          : canvas.toDataURL("image/png")
        link.click()
      }
    } catch (err) {
      console.error("[download] failed:", err)
      handlePrint()
    }
    setSavingImage(false)
  }

  function buildGoogleMapsUrl(dayStops: GeneratedStop[]) {
    const stops = dayStops.filter((s: GeneratedStop) => s.spot.lat !== 0 && s.spot.lng !== 0)
    if (stops.length === 0) return "https://maps.google.com"
    const waypoints = stops.slice(1, -1).map((s: GeneratedStop) => `${s.spot.lat},${s.spot.lng}`).join("|")
    const origin = `${stops[0].spot.lat},${stops[0].spot.lng}`
    const destination = `${stops[stops.length - 1].spot.lat},${stops[stops.length - 1].spot.lng}`
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ""}&travelmode=driving`
  }

  const currentDayStops = stopsByDay[selectedDay] ?? []

  return (
    <div ref={printRef}>
      {/* ── Page header ─────────────────────────────────────────── */}
      <div className="print-hidden flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🌴</span>
          <div>
            <h2 className="text-xl font-bold text-stone-900">Your Naawan Adventure Itinerary</h2>
            <p className="text-sm text-stone-500">Explore the best of Naawan, Misamis Oriental</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="rounded-xl gap-2" disabled={savingImage}>
                {savingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Download
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => handleDownload("png")}>
                <FileImage className="mr-2 h-4 w-4" />
                Download as PNG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDownload("jpg")}>
                <FileImage className="mr-2 h-4 w-4" />
                Download as JPG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDownload("pdf")}>
                <FileText className="mr-2 h-4 w-4" />
                Download as PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          {saved ? (
            <Button size="sm" onClick={handleCopyLink} className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white gap-2">
              {copied ? <><Check className="h-4 w-4" />Copied!</> : <><Share2 className="h-4 w-4" />Copy Link</>}
            </Button>
          ) : (
            <Button size="sm" onClick={() => setSaveOpen(true)} className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white gap-2">
              <Save className="h-4 w-4" />
              Save
            </Button>
          )}
          <Button variant="outline" size="sm" className="rounded-xl gap-2" onClick={onStartOver}>
            <RotateCcw className="h-4 w-4" />
            New Plan
          </Button>
        </div>
      </div>

      {/* ── Two-column layout ────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">

        {/* ── LEFT: Main content ────────────────────────────────── */}
        <div className="space-y-5">

          {/* 1. Trip Summary */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-stone-100 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-xs font-bold">1</span>
              <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Trip Summary</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 divide-x divide-stone-100">
              <div className="p-4 text-center">
                <CalendarDays className="h-5 w-5 text-violet-400 mx-auto mb-1" />
                <p className="text-[10px] text-stone-400 font-medium uppercase">Duration</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5">
                  {itinerary.numberOfDays} Day{itinerary.numberOfDays !== 1 ? "s" : ""}
                  {itinerary.numberOfDays > 1 ? ` / ${itinerary.numberOfDays - 1} Night${itinerary.numberOfDays > 2 ? "s" : ""}` : ""}
                </p>
              </div>
              <div className="p-4 text-center border-l border-stone-100">
                <MapPin className="h-5 w-5 text-orange-400 mx-auto mb-1" />
                <p className="text-[10px] text-stone-400 font-medium uppercase">Destinations</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5">{totalDestinations} Place{totalDestinations !== 1 ? "s" : ""}</p>
              </div>
              <div className="p-4 text-center border-l border-stone-100">
                <Navigation className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
                <p className="text-[10px] text-stone-400 font-medium uppercase">Total Distance</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5">{itinerary.totalTripDistanceKm.toFixed(1)} km</p>
                <p className="text-[10px] text-stone-400">Estimated</p>
              </div>
              <div className="p-4 text-center border-t border-l border-stone-100">
                <svg className="h-5 w-5 text-blue-400 mx-auto mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
                <p className="text-[10px] text-stone-400 font-medium uppercase">Travel Time</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5">{formatTravelTime(totalTravelMinutes)}</p>
                <p className="text-[10px] text-stone-400">Estimated</p>
              </div>
              <div className="p-4 text-center border-t border-l border-stone-100">
                {itinerary.hasOwnVehicle ? (
                  <Car className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
                ) : (
                  <Bus className="h-5 w-5 text-violet-400 mx-auto mb-1" />
                )}
                <p className="text-[10px] text-stone-400 font-medium uppercase">Transportation</p>
                <p className="text-sm font-bold text-stone-900 mt-0.5 truncate px-1">
                  {itinerary.hasOwnVehicle ? "Private Vehicle" : "Local Transport"}
                </p>
              </div>
              <div className="p-4 text-center border-t border-l border-stone-100">
                <CreditCard className="h-5 w-5 text-violet-400 mx-auto mb-1" />
                <p className="text-[10px] text-stone-400 font-medium uppercase">Est. Total Cost</p>
                <p className="text-sm font-bold text-violet-700 mt-0.5">{formatCurrency(itinerary.totalEstimatedCost)}</p>
                <p className="text-[10px] text-stone-400">For entire trip</p>
              </div>
            </div>

            {itinerary.startDate && (
              <div className="px-5 py-3 border-t border-stone-100 flex items-center gap-2 text-xs text-stone-500">
                <CalendarDays className="h-3.5 w-3.5" />
                Starting {formatDate(itinerary.startDate)} · From {itinerary.startingLocation}
                {themeConfig && (
                  <span
                    className="ml-auto inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: themeConfig.color }}
                  >
                    {themeConfig.label}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 2. Transportation Details */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-stone-100 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-xs font-bold">2</span>
              <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Transportation Details</h3>
            </div>

            {itinerary.hasOwnVehicle ? (
              <div className="p-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                    <Car className="h-6 w-6 text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-bold text-stone-900">Private Vehicle</p>
                    <p className="text-xs text-stone-500">Tourist's own vehicle — transport fees not included</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-emerald-600">₱0</span>
              </div>
            ) : (
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100">
                      <Bus className="h-6 w-6 text-violet-600" />
                    </div>
                    <div>
                      <p className="font-bold text-stone-900">Local Transport</p>
                      <p className="text-xs text-stone-500">Priced from registered transportation fare routes</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-violet-700">{formatCurrency(itinerary.totalTransportCost)}</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-violet-50 border border-violet-100 px-4 py-3">
                  <CheckCircle2 className="h-4 w-4 text-violet-500 shrink-0" />
                  <p className="text-xs text-violet-700">
                    Fares between destinations come from the tourism office's registered fare routes — not estimated.
                    Any leg without a registered fare is flagged in the notes below and excluded from this total.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 3. Destination Timeline */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-xs font-bold">3</span>
                <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Destination Timeline (by Day)</h3>
              </div>
              {isRecalculating && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-violet-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Updating route &amp; budget…
                </span>
              )}
            </div>
            {recalcError && (
              <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {recalcError}
              </div>
            )}
            <div className="p-5 space-y-3">
              {/* Day tabs */}
              {itinerary.numberOfDays > 1 && (
                <DayTabs
                  totalDays={itinerary.numberOfDays}
                  stopsByDay={stopsByDay}
                  selectedDay={selectedDay}
                  onSelect={setSelectedDay}
                />
              )}
              {/* All days */}
              <div className="space-y-3">
                {Array.from({ length: itinerary.numberOfDays }, (_, i) => i + 1).map((dayNum) => (
                  <ItineraryDayCard
                    key={dayNum}
                    dayNumber={dayNum}
                    totalDays={itinerary.numberOfDays}
                    date={itinerary.startDate}
                    stops={stopsByDay[dayNum] ?? []}
                    startingLocation={dayNum === 1 ? itinerary.startingLocation : undefined}
                    isExpanded={selectedDay === dayNum}
                    onToggle={() => setSelectedDay(selectedDay === dayNum ? (dayNum > 1 ? dayNum - 1 : dayNum + 1) : dayNum)}
                    cottageState={cottageState}
                    editState={editState}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 3b. Recommended Activities */}
          {itinerary.recommendedActivities.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-rose-600" />
                  <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Recommended Activities</h3>
                </div>
                <span className="text-xs bg-emerald-100 text-emerald-700 font-medium rounded-full px-2.5 py-0.5">
                  Confirmed — included in budget
                </span>
              </div>

              <div className="p-5 space-y-6">
                {Object.keys(activitiesByDay).map(Number).sort((a, b) => a - b).map((dayNum) => (
                  <div key={dayNum}>
                    {itinerary.numberOfDays > 1 && (
                      <p className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">Day {dayNum}</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {activitiesByDay[dayNum].map((a) => (
                        <div key={a.id} className="rounded-2xl border border-stone-100 overflow-hidden bg-stone-50">
                          {a.coverImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={a.coverImage} alt={a.name} className="h-20 w-full object-cover" />
                          ) : (
                            <div className="h-20 bg-gradient-to-br from-stone-100 to-stone-200 flex items-center justify-center">
                              <Ticket className="h-8 w-8 text-stone-300" />
                            </div>
                          )}
                          <div className="p-3 space-y-2">
                            <div>
                              <p className="font-bold text-stone-900 text-sm leading-tight">{a.name}</p>
                              <p className="text-xs text-stone-500">at {a.spotName}</p>
                              {a.description && <p className="text-xs text-stone-600 leading-relaxed mt-1">{a.description}</p>}
                            </div>
                            <div className="space-y-1 text-xs">
                              {a.scheduleInfo && (
                                <div className="flex items-center justify-between text-stone-500">
                                  <span>Schedule</span>
                                  <span className="font-semibold text-stone-700">{a.scheduleInfo}</span>
                                </div>
                              )}
                              <div className="flex items-center justify-between text-stone-500">
                                <span>Price</span>
                                <span className="font-semibold text-emerald-700">
                                  {a.price != null ? formatCurrency(a.price) + "/person" : "Free"}
                                </span>
                              </div>
                            </div>
                            <Link href={`/activities/${a.slug}`} className="block text-[10px] text-emerald-700 hover:underline">
                              View activity page
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Recommended Dining */}
          {itinerary.recommendedDining.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-xs font-bold">4</span>
                  <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Recommended Dining</h3>
                </div>
                <span className="text-xs bg-amber-100 text-amber-700 font-medium rounded-full px-2.5 py-0.5">
                  Estimated — included in budget
                </span>
              </div>

              <div className="p-5 space-y-6">
                {Object.keys(diningByDay).map(Number).sort((a, b) => a - b).map((dayNum) => (
                  <div key={dayNum}>
                    {itinerary.numberOfDays > 1 && (
                      <p className="text-xs font-bold text-stone-500 uppercase tracking-wide mb-2">Day {dayNum}</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {diningByDay[dayNum].map((d, i) => (
                        <div key={`${dayNum}-${d.meal}-${i}`} className="rounded-2xl border border-stone-100 overflow-hidden bg-stone-50">
                          {/* Meal tag */}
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
                          </div>

                          {d.coverImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={d.coverImage} alt={d.name} className="h-20 w-full object-cover" />
                          ) : (
                            <div className="h-20 bg-gradient-to-br from-stone-100 to-stone-200 flex items-center justify-center">
                              <UtensilsCrossed className="h-8 w-8 text-stone-300" />
                            </div>
                          )}

                          <div className="p-3 space-y-2">
                            <div>
                              <p className="font-bold text-stone-900 text-sm leading-tight">{d.name}</p>
                              <p className="text-xs text-stone-500">{d.cuisine}</p>
                              <p className="text-xs text-stone-600 leading-relaxed mt-1">{d.description}</p>
                              {d.address && <p className="text-[10px] text-stone-400 mt-1">{d.address}</p>}
                            </div>

                            <div className="space-y-1 text-xs">
                              <div className="flex items-center justify-between text-stone-500">
                                <span>Best Time</span>
                                <span className="font-semibold text-stone-700">{d.bestTime}</span>
                              </div>
                              <div className="flex items-center justify-between text-stone-500">
                                <span>Price Range</span>
                                <span className="font-semibold text-stone-700">{d.priceRange}</span>
                              </div>
                              <div className="flex items-center justify-between text-stone-500">
                                <span>Est. Cost / Person</span>
                                <span className="font-semibold text-amber-700">{formatCurrency(d.estimatedCostPerPerson)}</span>
                              </div>
                            </div>
                            {d.menuImage && (
                              <a href={d.menuImage} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-sky-600 hover:underline">
                                View menu photo
                              </a>
                            )}
                            {d.slug && (
                              <Link href={`/dining/${d.slug}`} className="block text-[10px] text-emerald-700 hover:underline">
                                View dining page
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <p className="text-xs text-stone-400 text-center">
                  Meal costs are estimates based on average menu prices — actual spending may vary by order and restaurant.
                </p>
              </div>
            </div>
          )}

          {/* 4b. Recommended Accommodation */}
          {itinerary.recommendedAccommodation && (
            <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Home className="h-4 w-4 text-sky-600" />
                  <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Recommended Accommodation</h3>
                </div>
                <span className="text-xs bg-amber-100 text-amber-700 font-medium rounded-full px-2.5 py-0.5">
                  Estimated — included in budget
                </span>
              </div>
              <div className="p-5 flex flex-col sm:flex-row gap-4">
                <div className="relative h-32 sm:w-48 shrink-0 rounded-xl overflow-hidden bg-stone-100">
                  {itinerary.recommendedAccommodation.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={itinerary.recommendedAccommodation.coverImage} alt={itinerary.recommendedAccommodation.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Home className="h-8 w-8 text-stone-300" />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <p className="font-bold text-stone-900">{itinerary.recommendedAccommodation.name}</p>
                  <p className="text-xs text-stone-500">{itinerary.recommendedAccommodation.address}</p>
                  <p className="text-xs text-stone-600">{itinerary.recommendedAccommodation.shortDesc}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 pt-1">
                    <span>{itinerary.recommendedAccommodation.roomTypeName}</span>
                    <span>{formatCurrency(itinerary.recommendedAccommodation.pricePerNight)}/night</span>
                    <span>{itinerary.recommendedAccommodation.numberOfNights} night{itinerary.recommendedAccommodation.numberOfNights !== 1 ? "s" : ""}</span>
                  </div>
                  <p className="text-sm font-bold text-amber-700 pt-1">
                    Total: {formatCurrency(itinerary.recommendedAccommodation.totalCost)}
                  </p>
                  <Link href={`/accommodations/${itinerary.recommendedAccommodation.slug}`} className="inline-block text-xs text-emerald-700 hover:underline">
                    View accommodation page
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* AI generation notes */}
          {itinerary.generationNotes.length > 0 && (
            <div className="bg-sky-50 rounded-2xl border border-sky-200 p-4 print-hidden">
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

          {/* Bottom actions */}
          <div className="flex flex-wrap gap-3 print-hidden">
            <Button
              className="rounded-xl bg-green-800 hover:bg-green-900 text-white"
              onClick={() => setMapOpen(true)}
            >
              <Map className="mr-2 h-4 w-4" />
              View Map
            </Button>
            {saved && (
              <Button asChild variant="outline" className="rounded-xl">
                <Link href={`/itinerary/${saved.shareToken}`} target="_blank">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  View Saved
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* ── RIGHT: Sticky sidebar ─────────────────────────────── */}
        <div className="space-y-4 lg:sticky lg:top-6 print-hidden">
          {/* 5. Final Cost Breakdown */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-stone-100 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-xs font-bold">5</span>
              <h3 className="text-sm font-bold text-stone-800 uppercase tracking-wide">Final Cost Breakdown</h3>
            </div>

            <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wide">Daily Budget</p>
                <p className="text-lg font-extrabold text-stone-900">{formatCurrency(budgetOverride)}</p>
              </div>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={openBudgetDialog}>
                {budgetWasIncreased ? "Edit Budget" : "Increase Budget"}
              </Button>
            </div>

            <div className="p-5 space-y-3">
              {/* A. Entrance Fees */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold">A</span>
                    <span className="text-xs font-bold text-stone-700">Entrance Fees</span>
                    <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">Confirmed</span>
                  </div>
                  <span className="text-xs font-bold text-orange-600">{formatCurrency(itinerary.totalEntranceCost)}</span>
                </div>
                <div className="space-y-1.5 pl-6">
                  {itinerary.stops.map((s) => {
                    const parts: string[] = []
                    if (itinerary.adultCount > 0) parts.push(`${itinerary.adultCount} Adult${itinerary.adultCount !== 1 ? "s" : ""} x ${formatCurrency(s.adultFeeApplied)}`)
                    if (itinerary.childCount > 0) parts.push(`${itinerary.childCount} Child${itinerary.childCount !== 1 ? "ren" : ""} x ${formatCurrency(s.childFeeApplied)}`)
                    if (itinerary.seniorCount > 0) parts.push(`${itinerary.seniorCount} Senior/PWD x ${formatCurrency(s.seniorFeeApplied)}`)
                    return (
                      <div key={s.spot.id} className="text-xs text-stone-500">
                        <div className="flex items-center justify-between">
                          <span className="truncate mr-2">{s.spot.name}</span>
                          <span className="shrink-0 font-medium">{s.entranceCost === 0 ? "Free" : formatCurrency(s.entranceCost)}</span>
                        </div>
                        {s.entranceCost > 0 && parts.length > 0 && (
                          <p className="text-[10px] text-stone-400">{parts.join(" + ")}</p>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="flex items-center justify-between border-t border-stone-100 mt-2 pt-2">
                  <span className="text-xs text-stone-400">Subtotal</span>
                  <span className="text-xs font-bold text-stone-700">{formatCurrency(itinerary.totalEntranceCost)}</span>
                </div>
              </div>

              {/* B. Cottage Rental (Optional) */}
              {(anyCottageAvailable || cottageTotal > 0) && (
                <div className="border-t border-stone-100 pt-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">B</span>
                      <span className="text-xs font-bold text-stone-700">Cottage Rental</span>
                      <span className="text-[10px] text-stone-400">(Optional)</span>
                    </div>
                    <span className="text-xs font-bold text-amber-600">
                      {cottageTotal > 0 ? formatCurrency(cottageTotal) : "None selected"}
                    </span>
                  </div>
                  {cottageTotal === 0 ? (
                    <p className="pl-6 text-xs text-stone-400">
                      {anyCottageAvailable
                        ? "Add one from the timeline above."
                        : "None of the selected destinations currently offer cottage rentals."}
                    </p>
                  ) : (
                    <div className="space-y-1 pl-6 text-xs text-stone-500">
                      <div className="grid grid-cols-[1fr_auto_auto] gap-x-2 font-semibold text-stone-600 text-[10px] uppercase tracking-wide pb-1 border-b border-stone-100">
                        <span>Destination</span><span>Cottage</span><span className="text-right">Cost</span>
                      </div>
                      {Object.entries(selectedCottages).map(([spotId, cottage]) => {
                        const stop = itinerary.stops.find((s) => s.spot.id === spotId)
                        return stop ? (
                          <div key={spotId} className="grid grid-cols-[1fr_auto_auto] gap-x-2 items-center">
                            <span className="truncate">{stop.spot.name}</span>
                            <span className="text-stone-600 font-medium whitespace-nowrap">{cottage.label}</span>
                            <span className="font-semibold text-right whitespace-nowrap">{formatCurrency(cottage.ratePerDay * itinerary.numberOfDays)}</span>
                          </div>
                        ) : null
                      })}
                      <div className="flex justify-between font-medium text-stone-600 pt-1 border-t border-stone-100">
                        <span>Subtotal</span>
                        <span>{formatCurrency(cottageTotal)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* C. Transportation */}
              <div className="border-t border-stone-100 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold">C</span>
                    <span className="text-xs font-bold text-stone-700">Transportation</span>
                    <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">Confirmed</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600">
                    {itinerary.hasOwnVehicle ? "₱0" : formatCurrency(itinerary.totalTransportCost)}
                  </span>
                </div>
                <div className="space-y-1 pl-6 text-xs text-stone-500">
                  {itinerary.hasOwnVehicle ? (
                    <p>Private vehicle — no fees</p>
                  ) : (
                    itinerary.stops.map((s) => (
                      <div key={s.spot.id} className="flex items-center justify-between gap-2">
                        <span className="truncate mr-2">{s.transportFromLabel} → {s.spot.name}</span>
                        <span className="shrink-0 font-medium">
                          {s.transportCostFromPrevious === 0 ? "—" : formatCurrency(s.transportCostFromPrevious)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Activities — admin-set prices, confirmed tier like entrance fees */}
              {itinerary.recommendedActivities.length > 0 && (
                <div className="border-t border-stone-100 pt-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100">
                        <Ticket className="h-3 w-3 text-rose-700" />
                      </span>
                      <span className="text-xs font-bold text-stone-700">Activities</span>
                      <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">Confirmed</span>
                    </div>
                    <span className="text-xs font-bold text-rose-600">{formatCurrency(itinerary.totalActivityCost)}</span>
                  </div>
                  <p className="text-xs text-stone-500 pl-6">
                    {itinerary.recommendedActivities.length} activit{itinerary.recommendedActivities.length !== 1 ? "ies" : "y"} × {itinerary.groupSize} traveler{itinerary.groupSize !== 1 ? "s" : ""}.
                  </p>
                </div>
              )}

              {/* Meals — estimated from average menu prices, now counted in the total */}
              {itinerary.recommendedDining.length > 0 && (
                <div className="border-t border-stone-100 pt-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100">
                        <UtensilsCrossed className="h-3 w-3 text-emerald-700" />
                      </span>
                      <span className="text-xs font-bold text-stone-700">Meals</span>
                      <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5">Estimated</span>
                    </div>
                    <span className="text-xs font-bold text-amber-600">{formatCurrency(itinerary.totalMealCost)}</span>
                  </div>
                  <p className="text-xs text-stone-500 pl-6">
                    Based on average menu prices for {itinerary.recommendedDining.length} meal{itinerary.recommendedDining.length !== 1 ? "s" : ""} × {itinerary.groupSize} traveler{itinerary.groupSize !== 1 ? "s" : ""} — actual spending may vary.
                  </p>
                </div>
              )}

              {/* Accommodation — estimated, only shown when overnight stay was requested */}
              {itinerary.recommendedAccommodation && (
                <div className="border-t border-stone-100 pt-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100">
                        <Home className="h-3 w-3 text-sky-700" />
                      </span>
                      <span className="text-xs font-bold text-stone-700">Accommodation</span>
                      <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5">Estimated</span>
                    </div>
                    <span className="text-xs font-bold text-amber-600">{formatCurrency(itinerary.totalAccommodationCost)}</span>
                  </div>
                  <p className="text-xs text-stone-500 pl-6">
                    {itinerary.recommendedAccommodation.name} — {itinerary.recommendedAccommodation.roomTypeName} × {itinerary.recommendedAccommodation.numberOfNights} night{itinerary.recommendedAccommodation.numberOfNights !== 1 ? "s" : ""}
                  </p>
                </div>
              )}

              {/* D. Other Expenses */}
              <div className="border-t border-stone-100 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-200 text-stone-600 text-[10px] font-bold">D</span>
                    <span className="text-xs font-bold text-stone-700">Other Expenses</span>
                    <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5">Estimated</span>
                  </div>
                  <span className="text-xs font-bold text-stone-600">{formatCurrency(itinerary.otherExpenses.total)}</span>
                </div>
                <div className="space-y-1 pl-6 text-xs text-stone-500">
                  <div className="flex justify-between">
                    <span>Parking Fees (est.)</span>
                    <span className="font-medium">{formatCurrency(itinerary.otherExpenses.parking)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Souvenirs / Pasalubong</span>
                    <span className="font-medium">{formatCurrency(itinerary.otherExpenses.souvenirs)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Contingency Fund</span>
                    <span className="font-medium">{formatCurrency(itinerary.otherExpenses.contingency)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-stone-600 pt-1 border-t border-stone-100">
                    <span>Subtotal</span>
                    <span>{formatCurrency(itinerary.otherExpenses.total)}</span>
                  </div>
                </div>
              </div>

              {/* Confirmed vs Estimated split */}
              <div className="border-t border-stone-100 pt-3 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-stone-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Confirmed (fees &amp; fares)
                </span>
                <span className="font-semibold text-stone-700">{formatCurrency(itinerary.confirmedCost)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-stone-500">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Estimated (meals, stay &amp; extras)
                </span>
                <span className="font-semibold text-stone-700">{formatCurrency(itinerary.estimatedCost + itinerary.otherExpenses.total + cottageTotal)}</span>
              </div>

              {/* Grand Total */}
              <div className={cn(
                "rounded-xl border-2 p-4 mt-1",
                remaining >= 0 ? "border-violet-200 bg-violet-50" : "border-red-200 bg-red-50"
              )}>
                <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">Grand Total (Estimated)</p>
                <p className={cn("text-2xl font-extrabold", remaining >= 0 ? "text-violet-700" : "text-red-700")}>
                  {formatCurrency(uiGrandTotal)}
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  {remaining >= 0
                    ? budgetWasIncreased ? "Within Budget ✅" : "Good luck and have a safe trip!"
                    : `${formatCurrency(Math.abs(remaining))} over budget`}
                </p>

                {remaining < 0 && (
                  <div className="mt-3 pt-3 border-t border-red-200 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Over Budget
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Button size="sm" className="flex-1 rounded-lg bg-red-600 hover:bg-red-700 text-white" onClick={openBudgetDialog}>
                        Increase Budget
                      </Button>
                      {Object.keys(selectedCottages).length > 0 && (
                        <Button size="sm" variant="outline" className="flex-1 rounded-lg border-red-300 text-red-700 hover:bg-red-100" onClick={chooseAnotherCottage}>
                          Choose Another Cottage
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Important Notes */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Info className="h-4 w-4 text-amber-600 shrink-0" />
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wide">Important Notes</p>
            </div>
            <ul className="space-y-1.5 text-xs text-amber-700">
              <li className="flex items-start gap-1.5"><span className="mt-0.5 shrink-0">•</span>Prices may change without prior notice.</li>
              <li className="flex items-start gap-1.5"><span className="mt-0.5 shrink-0">•</span>Bring extra budget for emergencies.</li>
              <li className="flex items-start gap-1.5"><span className="mt-0.5 shrink-0">•</span>Follow the rules and regulations of each destination.</li>
              <li className="flex items-start gap-1.5"><span className="mt-0.5 shrink-0">•</span>Keep the area clean and respect nature.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* ── Cottage Selection Modal ──────────────────────────────── */}
      <Dialog open={!!cottageModalSpotId} onOpenChange={(open) => { if (!open) setCottageModalSpotId(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Home className="h-4 w-4 text-amber-600" />
              Select a Cottage
            </DialogTitle>
          </DialogHeader>
          {cottageModalStop && (
            <div className="space-y-3">
              <p className="text-xs text-stone-500">
                Choose a cottage for <span className="font-semibold text-stone-700">{cottageModalStop.spot.name}</span>
              </p>
              <div className="space-y-2">
                {cottageModalStop.availableCottages.map((cottage) => (
                  <button
                    key={cottage.id}
                    type="button"
                    onClick={() => setPendingCottageChoice(cottage.id)}
                    className={cn(
                      "w-full flex items-center justify-between rounded-xl border-2 px-4 py-3 text-left transition-all",
                      pendingCottageChoice === cottage.id
                        ? "border-amber-500 bg-amber-50"
                        : "border-stone-200 bg-white hover:border-stone-300"
                    )}
                  >
                    <div>
                      <p className="text-sm font-semibold text-stone-900">{cottage.label}</p>
                      {cottage.description && (
                        <p className="text-xs text-stone-500">Good for {cottage.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-bold text-amber-700">{formatCurrency(cottage.ratePerDay)}</p>
                        <p className="text-[10px] text-stone-400">per day</p>
                      </div>
                      <div className={cn(
                        "h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0",
                        pendingCottageChoice === cottage.id ? "border-amber-500 bg-amber-500" : "border-stone-300"
                      )}>
                        {pendingCottageChoice === cottage.id && <div className="h-2 w-2 rounded-full bg-white" />}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-stone-400">
                Cost will be added to your Grand Total: {formatCurrency((cottageModalStop.availableCottages.find(c => c.id === pendingCottageChoice)?.ratePerDay ?? 0) * itinerary.numberOfDays)} total for {itinerary.numberOfDays} day{itinerary.numberOfDays !== 1 ? "s" : ""}
              </p>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setCottageModalSpotId(null)}>Cancel</Button>
                <Button
                  className="flex-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white"
                  onClick={confirmCottage}
                  disabled={!pendingCottageChoice}
                >
                  Confirm
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Adjust Daily Budget dialog ───────────────────────────── */}
      <Dialog open={budgetDialogOpen} onOpenChange={setBudgetDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Daily Budget</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-stone-500">
              Current Daily Budget: <span className="font-semibold text-stone-700">{formatCurrency(budgetOverride)}</span>
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="new-budget">New Budget (₱)</Label>
              <Input
                id="new-budget"
                type="number"
                min={0}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[500, 1000, 2000, 3000].map((amt) => (
                <Button
                  key={amt}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => bumpBudgetDraft(amt)}
                >
                  + ₱{amt.toLocaleString()}
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-stone-400">Your itinerary will be recalculated using the new budget.</p>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setBudgetDialogOpen(false)}>Cancel</Button>
              <Button
                className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white"
                onClick={applyBudgetIncrease}
                disabled={!Number(budgetDraft) || Number(budgetDraft) <= 0}
              >
                Update Budget
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Save dialog ──────────────────────────────────────────── */}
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
            <p className="text-xs text-stone-500">A shareable link will be created. No login required.</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setSaveOpen(false)} disabled={isPending}>Cancel</Button>
              <Button className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white" onClick={handleSave} disabled={isPending || !itineraryName.trim()}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Interactive Map Modal ────────────────────────────────── */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] flex flex-col">
          <DialogHeader className="px-4 pt-4 pb-3 border-b border-stone-100 shrink-0">
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Map className="h-4 w-4 text-violet-600" />
              Day {selectedDay} Route · {currentDayStops.length} stop{currentDayStops.length !== 1 ? "s" : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1">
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
            <div className="px-4 py-3 space-y-2">
              <div className="flex items-center gap-2 text-xs text-stone-500 py-1">
                <div className="h-5 w-5 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <MapPin className="h-3 w-3 text-blue-600" />
                </div>
                <span className="font-semibold text-stone-700">{itinerary.startingLocation}</span>
                <span className="ml-auto text-stone-400">Start</span>
              </div>
              {currentDayStops.map((stop: GeneratedStop, idx: number) => (
                <div key={stop.spot.id} className="flex items-center gap-2">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white text-[10px] font-bold">{idx + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-stone-900 truncate">{stop.spot.name}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-stone-500 shrink-0">
                    {idx > 0 && stop.distanceFromPreviousKm != null && (
                      <span className="text-blue-600 font-medium">{stop.distanceFromPreviousKm.toFixed(1)}km</span>
                    )}
                    <span className="text-stone-600 font-semibold">{formatCurrency(stop.entranceCost)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 border-t border-stone-100 divide-x divide-stone-100">
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Distance</p>
                <p className="text-sm font-bold text-stone-900">{currentDayStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0).toFixed(1)} km</p>
              </div>
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Travel</p>
                <p className="text-sm font-bold text-stone-900">~{currentDayStops.length * 15} min</p>
              </div>
              <div className="p-3 text-center">
                <p className="text-[10px] text-stone-400 uppercase font-medium">Cost</p>
                <p className="text-sm font-bold text-violet-700">{formatCurrency(currentDayStops.reduce((sum, s) => sum + s.entranceCost, 0))}</p>
              </div>
            </div>
          </div>
          <div className="shrink-0 border-t border-stone-100 p-3">
            <Button asChild className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white h-10 text-sm font-semibold">
              <a href={buildGoogleMapsUrl(currentDayStops)} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Open in Google Maps
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AddStopDialog
        open={addStopDay !== null}
        dayNumber={addStopDay ?? selectedDay}
        excludeSpotIds={itinerary.stops.map((s) => s.spot.id)}
        onClose={() => setAddStopDay(null)}
        onSelect={handleAddStop}
      />
    </div>
  )
}
