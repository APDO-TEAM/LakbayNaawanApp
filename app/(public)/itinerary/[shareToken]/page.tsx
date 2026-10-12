import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import {
  CalendarDays,
  Users,
  MapPin,
  Clock,
  Banknote,
  Bus,
  ArrowLeft,
  Info,
  AlertCircle,
  UtensilsCrossed,
  LogIn,
  LogOut,
  Ticket,
  Plane,
  ExternalLink,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { getPublicItinerary } from "@/lib/services/itinerary.service"

type PublicItinerary = NonNullable<Awaited<ReturnType<typeof getPublicItinerary>>>
type ItineraryStop = PublicItinerary["stops"][number]
import { Badge } from "@/components/ui/badge"
import { CostBreakdownCard } from "@/components/features/itinerary/cost-breakdown-card"
import { BudgetHealthIndicator } from "@/components/features/itinerary/budget-health-indicator"
import { ItineraryMapPreview } from "@/components/features/itinerary/itinerary-map-preview"
import { THEMES } from "@/lib/constants/itinerary-themes"

type ThemeItem = (typeof THEMES)[number]
import { PrintShareButtons } from "./print-share-buttons"
import { formatDate, formatCurrency } from "@/lib/utils/format"
import { mergeSavedDay } from "@/lib/services/itinerary-timeline"
type BudgetStatus = "WITHIN_BUDGET" | "NEAR_LIMIT" | "OVER_BUDGET"

interface PageProps {
  params: Promise<{ shareToken: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { shareToken } = await params
  const itinerary = await getPublicItinerary(shareToken)
  if (!itinerary) return { title: "Itinerary Not Found" }

  const themeLabel = THEMES.find((t: ThemeItem) => t.value === itinerary.theme)?.label ?? itinerary.theme

  return {
    title: itinerary.name,
    description: `${itinerary.numberOfDays}-day Naawan travel itinerary · ${themeLabel} · ${itinerary.stops.length} destinations`,
    openGraph: {
      title: `${itinerary.name} | LakbayNaawan`,
      type: "article",
    },
  }
}

export default async function PublicItineraryPage({ params }: PageProps) {
  const { shareToken } = await params
  const itinerary = await getPublicItinerary(shareToken)

  if (!itinerary) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 text-center max-w-md w-full">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 mx-auto mb-4">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">Itinerary No Longer Available</h1>
          <p className="text-stone-600 text-base">
            This link may have expired, been removed, or the itinerary was never saved. Generate a
            new one to keep planning your Naawan trip.
          </p>
          <Button asChild className="mt-6 rounded-xl" variant="outline">
            <Link href="/itinerary">Plan a New Itinerary</Link>
          </Button>
        </div>
      </div>
    )
  }

  const themeConfig = THEMES.find((t: ThemeItem) => t.value === itinerary.theme)

  const travelerBreakdown = [
    itinerary.adultCount > 0 ? `${itinerary.adultCount} Adult${itinerary.adultCount !== 1 ? "s" : ""}` : null,
    itinerary.childCount > 0 ? `${itinerary.childCount} Child${itinerary.childCount !== 1 ? "ren" : ""}` : null,
    itinerary.seniorCount > 0 ? `${itinerary.seniorCount} Senior/PWD` : null,
  ].filter(Boolean).join(", ")

  // Group stops by day, then re-interleave each day's saved meals and
  // check-in/check-out snapshot so the shared/printed view matches the
  // timeline the tourist finalized. Itineraries saved before meals/stays were
  // snapshotted simply have none, and render stops-only as before.
  const stopsByDay: Record<number, ItineraryStop[]> = {}
  for (const stop of itinerary.stops) {
    if (!stopsByDay[stop.dayNumber]) stopsByDay[stop.dayNumber] = []
    stopsByDay[stop.dayNumber].push(stop)
  }
  const timelineDays = Array.from({ length: itinerary.numberOfDays }, (_, i) => i + 1)
    .map((dayNum) => ({
      dayNum,
      items: mergeSavedDay(dayNum, stopsByDay[dayNum] ?? [], itinerary.savedMeals, itinerary.savedAccommodation),
    }))
    .filter((d) => d.items.length > 0)
  const totalAccommodationCost = itinerary.savedAccommodation.reduce((sum, a) => sum + a.cost, 0)

  const mapStops = itinerary.stops.map((s: ItineraryStop) => ({
    name: s.spot.name,
    lat: s.spot.lat,
    lng: s.spot.lng,
    order: (s.dayNumber - 1) * 10 + s.order,
    dayNumber: s.dayNumber,
    color: s.spot.category?.color ?? "#059669",
  }))

  return (
    <div className="min-h-screen bg-stone-50 print:bg-white">
      {/* Header */}
      <div className="bg-emerald-950 py-8 sm:py-10 px-4 print:hidden">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/itinerary"
            className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-white text-sm mb-4 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Plan Another Trip
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              {themeConfig && (
                <Badge className="mb-3 rounded-full text-xs border-0 bg-emerald-800 text-emerald-200">
                  {themeConfig.label}
                </Badge>
              )}
              <h1 className="text-3xl font-bold text-white">{itinerary.name}</h1>
              <div className="flex flex-wrap gap-4 mt-3 text-emerald-300 text-sm">
                {itinerary.startDate && (
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" />
                    {formatDate(itinerary.startDate)} · {itinerary.numberOfDays} day{itinerary.numberOfDays !== 1 ? "s" : ""}
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  {itinerary.groupSize} person{itinerary.groupSize !== 1 ? "s" : ""}
                  {travelerBreakdown && <span className="text-emerald-400/70"> ({travelerBreakdown})</span>}
                </span>
                {itinerary.startingLocation && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" />
                    from {itinerary.startingLocation}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-emerald-400 text-sm">Total Estimated Cost</p>
              <p className="text-3xl font-bold text-white">
                {formatCurrency(itinerary.totalEstimatedCost)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Print header (hidden on screen) */}
      <div className="hidden print:block px-6 py-4 border-b">
        <h1 className="text-2xl font-bold">{itinerary.name}</h1>
        <p className="text-sm text-stone-500 mt-1">
          {itinerary.numberOfDays} days · {itinerary.groupSize} persons
          {travelerBreakdown && ` (${travelerBreakdown})`} · {itinerary.startingLocation} · Generated by LakbayNaawan
        </p>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-4 sm:py-8">
        {/* Action buttons */}
        <div className="mb-6 print:hidden">
          <PrintShareButtons shareToken={itinerary.shareToken} />
        </div>

        {/* Budget health */}
        <BudgetHealthIndicator
          budget={itinerary.budget}
          estimated={itinerary.totalEstimatedCost}
          status={itinerary.budgetStatus as BudgetStatus}
          className="mb-6 print:hidden"
        />

        {/* Notes */}
        {itinerary.generationNotes && (
          <div className="bg-sky-50 rounded-2xl border border-sky-200 p-4 mb-6 print:hidden">
            <div className="flex items-center gap-2 mb-1">
              <Info className="h-4 w-4 text-sky-600" />
              <p className="text-sm font-semibold text-sky-800">Itinerary Notes</p>
            </div>
            <p className="text-xs text-sky-700">{itinerary.generationNotes}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Day-by-day */}
          <div className="lg:col-span-2 space-y-10">
            {timelineDays.map(({ dayNum, items }) => {
                const dayDate = itinerary.startDate
                  ? (() => {
                      try {
                        const d = new Date(itinerary.startDate)
                        d.setDate(d.getDate() + Number(dayNum) - 1)
                        return d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" })
                      } catch { return `Day ${dayNum}` }
                    })()
                  : `Day ${dayNum}`

                return (
                  <div key={dayNum}>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white text-sm font-bold shrink-0">
                        {dayNum}
                      </div>
                      <div>
                        <p className="font-semibold text-stone-900">Day {dayNum}</p>
                        <p className="text-xs text-stone-500">{dayDate}</p>
                      </div>
                    </div>

                    <div className="space-y-3 pl-5 border-l-2 border-emerald-100">
                      {dayNum === 1 && itinerary.originTravelGuide && (
                        <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50/60 px-4 py-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                            <Plane className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-stone-900">
                              Travel Guide — From {itinerary.originTravelGuide.originCity} to Naawan
                            </p>
                            {itinerary.originTravelGuide.steps.length > 0 && (
                              <p className="text-xs text-stone-500 mt-0.5">
                                {itinerary.originTravelGuide.steps.map((s) => s.title).join(" → ")}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-3 mt-1.5 print:hidden">
                              <Link
                                href={`/travel-guide?city=${encodeURIComponent(itinerary.originTravelGuide.originCity)}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                              >
                                View Full Travel Guide
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                              {itinerary.originTravelGuide.googleMapsUrl && (
                                <a
                                  href={itinerary.originTravelGuide.googleMapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                                >
                                  View on Google Maps
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                      {items.map((item, itemIdx) => {
                        if (item.type === "MEAL") {
                          const m = item.meal
                          return (
                            <div key={`meal-${m.meal}-${itemIdx}`} className="flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                                <UtensilsCrossed className="h-4 w-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-stone-900">
                                  <span className="text-xs font-semibold text-stone-500">{m.estimatedTime} — </span>
                                  <span className="text-xs font-bold uppercase text-amber-800">{m.meal}</span>
                                  <span className="font-semibold"> · {m.name}</span>
                                </p>
                              </div>
                              <span className="shrink-0 text-xs font-semibold text-amber-700">~{formatCurrency(m.cost)}</span>
                            </div>
                          )
                        }
                        if (item.type === "ACCOMMODATION_CHECKIN" || item.type === "ACCOMMODATION_CHECKOUT") {
                          const a = item.accommodation
                          const isCheckin = item.type === "ACCOMMODATION_CHECKIN"
                          return (
                            <div key={`${item.type}-${itemIdx}`} className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50/60 px-4 py-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                                {isCheckin ? <LogIn className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-stone-900">
                                  <span className="text-xs font-bold uppercase text-sky-800">{isCheckin ? "Check-in" : "Check-out"}</span>
                                  <span className="font-semibold"> · {a.name}</span>
                                </p>
                                {a.roomTypeName && <p className="text-xs text-stone-500">{a.roomTypeName}</p>}
                              </div>
                              {isCheckin && <span className="shrink-0 text-xs font-semibold text-amber-700">~{formatCurrency(a.cost)}/night</span>}
                            </div>
                          )
                        }
                        const stop = item.stop
                        const idx = stop.order - 1
                        return (
                        <div key={stop.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
                          <div className="flex gap-3 p-3 sm:p-4">
                            <div className="flex flex-col items-center gap-1 shrink-0">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                                {stop.order}
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex gap-3 mb-2">
                                <div className="relative h-16 w-16 shrink-0 rounded-xl overflow-hidden bg-stone-100">
                                  {stop.spot.coverImage ? (
                                    <Image src={stop.spot.coverImage} alt={stop.spot.name} fill className="object-cover" sizes="64px" />
                                  ) : (
                                    <div className="absolute inset-0 flex items-center justify-center" style={{ backgroundColor: (stop.spot.category?.color ?? "#10b981") + "22" }}>
                                      <MapPin className="h-5 w-5 opacity-40" style={{ color: stop.spot.category?.color ?? "#10b981" }} />
                                    </div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  {stop.spot.category && (
                                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold text-white mb-1" style={{ backgroundColor: stop.spot.category.color }}>
                                      {stop.spot.category.name}
                                    </span>
                                  )}
                                  <h4 className="font-semibold text-stone-900 text-sm leading-tight">
                                    <Link href={`/destinations/${stop.spot.slug}`} className="hover:text-emerald-700">
                                      {stop.spot.name}
                                    </Link>
                                  </h4>
                                  <p className="text-xs text-stone-400">{stop.spot.barangay ? `${stop.spot.barangay}, ` : ""}Naawan</p>
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {stop.estimatedArrivalTime && (
                                  <span className="flex items-center gap-1 text-xs text-stone-600 rounded-lg bg-stone-50 border border-stone-100 px-2 py-1">
                                    <Clock className="h-3 w-3 text-emerald-600" />
                                    {stop.estimatedArrivalTime} · ~{stop.estimatedDurationMinutes}min
                                  </span>
                                )}
                                <span className={`flex items-center gap-1 text-xs rounded-lg border px-2 py-1 ${stop.entranceCost === 0 ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-stone-50 border-stone-100 text-stone-600"}`}>
                                  <Banknote className="h-3 w-3" />
                                  {stop.entranceCost === 0 ? "Free" : formatCurrency(stop.entranceCost)}
                                </span>
                                {idx > 0 && stop.transportCostFromPrevious > 0 && (
                                  <span className="flex items-center gap-1 text-xs text-sky-700 rounded-lg bg-sky-50 border border-sky-100 px-2 py-1">
                                    <Bus className="h-3 w-3" />
                                    +{formatCurrency(stop.transportCostFromPrevious)}
                                    {stop.distanceFromPreviousKm && ` · ${stop.distanceFromPreviousKm}km`}
                                  </span>
                                )}
                              </div>
                              {stop.selectedActivities.length > 0 && (
                                <div className="mt-2 rounded-lg border border-rose-100 bg-rose-50/60 px-2.5 py-1.5 text-xs text-rose-800">
                                  <span className="inline-flex items-center gap-1 font-semibold">
                                    <Ticket className="h-3 w-3" />
                                    Activities:
                                  </span>{" "}
                                  {stop.selectedActivities.map((a) => a.name).join(", ")}
                                  {stop.activityCost > 0 && <span className="font-semibold"> · {formatCurrency(stop.activityCost)}</span>}
                                </div>
                              )}
                              {stop.notes && <p className="text-xs text-stone-500 mt-2 leading-relaxed">{stop.notes}</p>}
                            </div>
                          </div>
                        </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
          </div>

          {/* Sidebar */}
          <div className="space-y-4 print:hidden">
            <CostBreakdownCard
              totalEntranceCost={itinerary.totalEntranceCost}
              totalTransportCost={itinerary.totalTransportCost}
              totalEstimatedCost={itinerary.totalEstimatedCost}
              budget={itinerary.budget}
              budgetStatus={itinerary.budgetStatus as BudgetStatus}
              groupSize={itinerary.groupSize}
              includeMeals={itinerary.includeMeals}
              totalActivityCost={itinerary.totalActivityCost}
              totalMealCost={itinerary.totalMealCost}
              totalAccommodationCost={totalAccommodationCost}
            />

            {mapStops.length > 0 && (
              <ItineraryMapPreview stops={mapStops} className="h-56" />
            )}
          </div>
        </div>

        {/* Print cost summary */}
        <div className="hidden print:block mt-8 border-t pt-6">
          <h3 className="font-semibold text-stone-900 mb-3">Cost Summary</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div><p className="text-stone-500">Entrance</p><p className="font-semibold">{formatCurrency(itinerary.totalEntranceCost)}</p></div>
            <div><p className="text-stone-500">Transport</p><p className="font-semibold">{formatCurrency(itinerary.totalTransportCost)}</p></div>
            {itinerary.totalActivityCost > 0 && (
              <div><p className="text-stone-500">Activities</p><p className="font-semibold">{formatCurrency(itinerary.totalActivityCost)}</p></div>
            )}
            {itinerary.totalMealCost > 0 && (
              <div><p className="text-stone-500">Meals (est.)</p><p className="font-semibold">{formatCurrency(itinerary.totalMealCost)}</p></div>
            )}
            {totalAccommodationCost > 0 && (
              <div><p className="text-stone-500">Accommodation (est.)</p><p className="font-semibold">{formatCurrency(totalAccommodationCost)}</p></div>
            )}
            <div><p className="text-stone-500">Total</p><p className="font-bold text-lg">{formatCurrency(itinerary.totalEstimatedCost)}</p></div>
          </div>
          <p className="text-xs text-stone-400 mt-2">Meal and accommodation costs are estimates. The total also includes estimated other expenses (parking, souvenirs, contingency) and any cottage rental chosen.</p>
          <p className="text-xs text-stone-400 mt-4">Generated by LakbayNaawan — Naawan Tourism Office · lakbaynaawan.ph</p>
        </div>
      </div>
    </div>
  )
}
