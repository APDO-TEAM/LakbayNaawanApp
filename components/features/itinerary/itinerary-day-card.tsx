"use client"

import { MapPin, Clock, Navigation, Car, CheckCircle2, ChevronDown, Home, Plus, X, ArrowUp, ArrowDown, Trash2 } from "lucide-react"
import { ItineraryStopCard, formatDurationHrs } from "./itinerary-stop-card"
import type { GeneratedStop, CottageOption } from "@/lib/services/itinerary.service"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

export interface CottageState {
  includeCottage: boolean
  selectedCottages: Record<string, CottageOption>
  onAddCottage: (spotId: string) => void
  onRemoveCottage: (spotId: string) => void
}

export interface EditState {
  onRemoveStop: (spotId: string) => void
  onMoveStop: (spotId: string, direction: -1 | 1) => void
  onAddStopClick: (dayNumber: number) => void
  isRecalculating: boolean
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function addMinutesToTime12(time12: string, minutes: number): string {
  const m = time12.match(/(\d+):(\d+)\s*(AM|PM)/i)
  if (!m) return time12
  const h = parseInt(m[1])
  const min = parseInt(m[2])
  const period = m[3].toUpperCase()
  let t24 = h
  if (period === "PM" && h !== 12) t24 = h + 12
  if (period === "AM" && h === 12) t24 = 0
  const totalMins = t24 * 60 + min + minutes
  const nh = Math.floor(totalMins / 60) % 24
  const nm = totalMins % 60
  const suffix = nh >= 12 ? "PM" : "AM"
  const h12 = nh % 12 || 12
  return `${h12}:${String(nm).padStart(2, "0")} ${suffix}`
}

function estimateTravelMinutes(distanceKm: number | null): number {
  if (!distanceKm || distanceKm === 0) return 15
  return Math.max(10, Math.round(distanceKm * 4))
}

function getDayThemeLabel(stops: GeneratedStop[]): string {
  if (stops.length === 0) return ""
  const counts: Record<string, number> = {}
  for (const s of stops) {
    const name = s.spot.category?.name
    if (name) counts[name] = (counts[name] ?? 0) + 1
  }
  return Object.entries(counts).sort(([, a], [, b]) => b - a)[0]?.[0] ?? ""
}

function getDayDate(date: string | null, dayNumber: number): string {
  if (!date) return `Day ${dayNumber}`
  try {
    const d = new Date(date)
    d.setDate(d.getDate() + dayNumber - 1)
    return d.toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" })
  } catch {
    return `Day ${dayNumber}`
  }
}

// ─── DayTabs ──────────────────────────────────────────────────────────────────

interface DayTabsProps {
  totalDays: number
  stopsByDay: Record<number, GeneratedStop[]>
  selectedDay: number
  onSelect: (day: number) => void
}

export function DayTabs({ totalDays, stopsByDay, selectedDay, onSelect }: DayTabsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
      {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => {
        const themeLabel = getDayThemeLabel(stopsByDay[day] ?? [])
        const active = day === selectedDay
        return (
          <button
            key={day}
            type="button"
            onClick={() => onSelect(day)}
            className={cn(
              "flex flex-col items-start gap-0 rounded-xl px-4 py-2.5 whitespace-nowrap transition-all shrink-0",
              active
                ? "bg-violet-600 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-600 hover:border-violet-300 hover:text-violet-700"
            )}
          >
            <span className={cn("text-xs font-bold", active ? "text-white" : "text-stone-800")}>
              Day {day}
            </span>
            {themeLabel && (
              <span className={cn("text-[10px] leading-tight", active ? "text-violet-200" : "text-stone-400")}>
                {themeLabel}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// ─── Collapsed Day Row ────────────────────────────────────────────────────────

interface CollapsedDayRowProps {
  dayNumber: number
  stops: GeneratedStop[]
  date: string | null
  onClick: () => void
}

function CollapsedDayRow({ dayNumber, stops, date, onClick }: CollapsedDayRowProps) {
  const themeLabel = getDayThemeLabel(stops)
  const dateStr = getDayDate(date, dayNumber)
  const totalDist = stops.reduce((s, st) => s + (st.distanceFromPreviousKm ?? 0), 0)
  const totalTravel = stops.reduce((s, st) => s + estimateTravelMinutes(st.distanceFromPreviousKm), 0)
  const totalEntrance = stops.reduce((s, st) => s + st.entranceCost, 0)
  const dayTotal = stops.reduce((s, st) => s + st.entranceCost + st.transportCostFromPrevious, 0)

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-5 py-4 hover:border-violet-300 hover:bg-violet-50/50 transition-all text-left group"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-700 text-sm font-bold shrink-0 group-hover:bg-violet-100 group-hover:text-violet-700 transition-colors">
          {dayNumber}
        </div>
        <div>
          <p className="font-semibold text-stone-900 text-sm">
            Day {dayNumber}{themeLabel ? ` – ${themeLabel}` : ""}
          </p>
          <p className="text-xs text-stone-400">{dateStr}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs text-stone-500 shrink-0">
        <span className="hidden sm:flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          {stops.length} Place{stops.length !== 1 ? "s" : ""}
        </span>
        <span className="hidden md:flex items-center gap-1">
          <Navigation className="h-3 w-3" />
          {totalDist.toFixed(1)} km
        </span>
        <span className="hidden md:flex items-center gap-1">
          <Clock className="h-3 w-3" />
          ~{totalTravel} min
        </span>
        <span className="font-bold text-stone-700">{formatCurrency(dayTotal)}</span>
        <ChevronDown className="h-4 w-4 text-stone-400 group-hover:text-violet-500 transition-colors" />
      </div>
    </button>
  )
}

// ─── Expanded Day ─────────────────────────────────────────────────────────────

interface ExpandedDayProps {
  dayNumber: number
  totalDays: number
  date: string | null
  stops: GeneratedStop[]
  startingLocation?: string
  onCollapse: () => void
  cottageState?: CottageState
  editState?: EditState
}

function ExpandedDay({ dayNumber, totalDays, date, stops, startingLocation, onCollapse, cottageState, editState }: ExpandedDayProps) {
  const themeLabel = getDayThemeLabel(stops)
  const dateStr = getDayDate(date, dayNumber)
  const totalDist = stops.reduce((s, st) => s + (st.distanceFromPreviousKm ?? 0), 0)
  const totalTravel = stops.reduce((s, st) => s + estimateTravelMinutes(st.distanceFromPreviousKm), 0)
  const totalEntrance = stops.reduce((s, st) => s + st.entranceCost, 0)
  const dayTotal = stops.reduce((s, st) => s + st.entranceCost + st.transportCostFromPrevious, 0)

  return (
    <div className="rounded-2xl border border-violet-200 bg-white overflow-hidden shadow-sm">
      {/* Day header — click to collapse */}
      <button
        type="button"
        onClick={onCollapse}
        className="w-full flex items-center justify-between px-5 py-4 border-b border-stone-100 hover:bg-stone-50 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white text-sm font-bold shrink-0">
            {dayNumber}
          </div>
          <div>
            <p className="font-bold text-stone-900">
              DAY {dayNumber}{themeLabel ? ` – ${themeLabel}` : ""}
            </p>
            <p className="text-xs text-stone-500">{dateStr}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-stone-500 flex-wrap justify-end">
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{stops.length} Places</span>
          <span className="hidden sm:flex items-center gap-1"><Navigation className="h-3 w-3" />{totalDist.toFixed(1)} km</span>
          <span className="hidden sm:flex items-center gap-1"><Clock className="h-3 w-3" />~{totalTravel} min</span>
          <span className="font-semibold text-violet-700">{formatCurrency(dayTotal)}</span>
          <ChevronDown className="h-4 w-4 text-stone-400 rotate-180" />
        </div>
      </button>

      {/* Timeline body */}
      <div className="p-5">
        {/* Starting point */}
        {startingLocation && (
          <div className="flex gap-3 mb-0">
            {/* Left: time */}
            <div className="w-16 shrink-0 text-right pt-1">
              <p className="text-xs font-bold text-stone-700">8:00 AM</p>
              <p className="text-[10px] text-stone-400">Start</p>
            </div>
            {/* Center: circle + line */}
            <div className="flex flex-col items-center shrink-0 w-9">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 border-2 border-blue-400 z-10">
                <MapPin className="h-4 w-4 text-blue-600" />
              </div>
              <div className="w-0.5 bg-stone-200 flex-1 mt-1 min-h-[24px]" />
            </div>
            {/* Right: content */}
            <div className="flex-1 min-w-0 pb-4">
              <p className="text-sm font-bold text-stone-900">{startingLocation}</p>
              <p className="text-xs text-stone-400">Your adventure begins here!</p>
            </div>
          </div>
        )}

        {/* Stops */}
        {stops.map((stop, idx) => {
          const departureTime = addMinutesToTime12(stop.estimatedArrivalTime, stop.estimatedDurationMinutes)
          const isLast = idx === stops.length - 1
          const nextStop = stops[idx + 1]
          const nextTravelMins = estimateTravelMinutes(nextStop?.distanceFromPreviousKm ?? null)

          return (
            <div key={stop.spot.id}>
              {/* Stop row */}
              <div className="flex gap-3">
                {/* Left: arrival time + travel info */}
                <div className="w-16 shrink-0 text-right pt-1">
                  <p className="text-xs font-bold text-stone-700">{stop.estimatedArrivalTime}</p>
                  {idx > 0 && stop.distanceFromPreviousKm != null && (
                    <p className="text-[10px] text-stone-400 leading-tight mt-0.5">
                      ~{estimateTravelMinutes(stop.distanceFromPreviousKm)}min
                      <br />{stop.distanceFromPreviousKm.toFixed(1)}km
                    </p>
                  )}
                </div>

                {/* Center: numbered circle + vertical connector */}
                <div className="flex flex-col items-center shrink-0 w-9">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white text-sm font-bold shadow-md z-10">
                    {idx + 1}
                  </div>
                  {!isLast && <div className="w-0.5 bg-stone-200 flex-1 mt-1 min-h-[80px]" />}
                </div>

                {/* Right: stop card + optional cottage rental */}
                <div className="flex-1 min-w-0 pb-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <ItineraryStopCard stop={stop} stopNumber={idx + 1} departureTime={departureTime} />
                    </div>
                    {editState && (
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => editState.onMoveStop(stop.spot.id, -1)}
                          disabled={editState.isRecalculating || idx === 0}
                          className="flex h-6 w-6 items-center justify-center rounded-lg border border-stone-200 text-stone-500 hover:border-violet-300 hover:text-violet-600 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          aria-label="Move earlier"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => editState.onMoveStop(stop.spot.id, 1)}
                          disabled={editState.isRecalculating || isLast}
                          className="flex h-6 w-6 items-center justify-center rounded-lg border border-stone-200 text-stone-500 hover:border-violet-300 hover:text-violet-600 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          aria-label="Move later"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => editState.onRemoveStop(stop.spot.id)}
                          disabled={editState.isRecalculating}
                          className="flex h-6 w-6 items-center justify-center rounded-lg border border-red-200 text-red-500 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                          aria-label="Remove destination"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Cottage rental UI (shown for any stop with available cottages) */}
                  {cottageState && stop.availableCottages.length > 0 && (() => {
                    const selected = cottageState.selectedCottages[stop.spot.id]
                    return selected ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <Home className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold text-amber-800">Cottage Rental</p>
                                <span className="text-[10px] bg-amber-200 text-amber-800 rounded-full px-1.5 py-0.5 font-semibold">Selected</span>
                              </div>
                              <p className="text-xs font-semibold text-amber-900 mt-0.5">{selected.label}</p>
                              {selected.description && (
                                <p className="text-[11px] text-amber-600">Capacity: {selected.description}</p>
                              )}
                              <p className="text-xs font-bold text-amber-700 mt-0.5">{formatCurrency(selected.ratePerDay)}/day</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => cottageState.onAddCottage(stop.spot.id)}
                              className="text-[11px] text-amber-700 font-semibold hover:text-amber-900 underline-offset-2 hover:underline"
                            >
                              Change
                            </button>
                            <button
                              type="button"
                              onClick={() => cottageState.onRemoveCottage(stop.spot.id)}
                              className="flex items-center justify-center h-5 w-5 rounded-full bg-amber-200 text-amber-700 hover:bg-amber-300 transition-colors"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Home className="h-4 w-4 text-stone-400" />
                          <div>
                            <p className="text-xs font-semibold text-stone-600">Cottage Rental</p>
                            <p className="text-[11px] text-stone-400">Not Included — Add a cottage to include in trip cost</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => cottageState.onAddCottage(stop.spot.id)}
                          className="flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-200 transition-colors shrink-0"
                        >
                          <Plus className="h-3 w-3" />
                          Add Cottage Rental
                        </button>
                      </div>
                    )
                  })()}
                </div>
              </div>

              {/* Travel connector between stops */}
              {!isLast && (
                <div className="flex gap-3 mb-3">
                  <div className="w-16 shrink-0" />
                  <div className="w-9 shrink-0 flex items-center justify-center">
                    <Car className="h-3.5 w-3.5 text-stone-400" />
                  </div>
                  <div className="flex-1 min-w-0 rounded-xl bg-stone-50 border border-stone-100 px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-600">Travel to next destination</span>
                      <span className="text-stone-400 hidden sm:inline">
                        {nextStop?.distanceFromPreviousKm != null
                          ? `Distance: ${nextStop.distanceFromPreviousKm.toFixed(1)} km • `
                          : ""}
                        Est. Travel Time: ~{nextTravelMins} min
                      </span>
                    </div>
                    {nextStop && (
                      <div className="flex items-center justify-between text-xs mt-0.5">
                        <span className="text-stone-400">Fare</span>
                        <span className="font-semibold text-violet-600">
                          {nextStop.transportCostFromPrevious > 0 ? formatCurrency(nextStop.transportCostFromPrevious) : "Not available"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Travel back (after last stop) */}
              {isLast && (
                <div className="flex gap-3 mt-1">
                  <div className="w-16 shrink-0" />
                  <div className="w-9 shrink-0 flex items-center justify-center">
                    <Car className="h-3.5 w-3.5 text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0 rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-emerald-700">Travel back to hotel / accommodation</span>
                      {stop.distanceFromPreviousKm != null && (
                        <span className="text-emerald-500 hidden sm:inline">
                          Distance: {stop.distanceFromPreviousKm.toFixed(1)} km • Est. Travel Time: ~{estimateTravelMinutes(stop.distanceFromPreviousKm)} min
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {editState && (
          <button
            type="button"
            onClick={() => editState.onAddStopClick(dayNumber)}
            disabled={editState.isRecalculating}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-stone-200 py-3 text-sm font-medium text-stone-500 hover:border-violet-300 hover:text-violet-600 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Destination to Day {dayNumber}
          </button>
        )}

        {/* Day Summary */}
        <div className="mt-5 rounded-xl bg-stone-50 border border-stone-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            <p className="text-xs font-bold text-stone-500 uppercase tracking-wider">Day {dayNumber} Summary</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div>
              <p className="text-[10px] text-stone-400 font-medium uppercase">Places</p>
              <p className="text-sm font-bold text-stone-900 mt-0.5">{stops.length}</p>
            </div>
            <div>
              <p className="text-[10px] text-stone-400 font-medium uppercase">Distance</p>
              <p className="text-sm font-bold text-stone-900 mt-0.5">{totalDist.toFixed(1)} km</p>
            </div>
            <div>
              <p className="text-[10px] text-stone-400 font-medium uppercase">Travel Time</p>
              <p className="text-sm font-bold text-stone-900 mt-0.5">~{totalTravel} min</p>
            </div>
            <div>
              <p className="text-[10px] text-stone-400 font-medium uppercase">Entrance Fees</p>
              <p className="text-sm font-bold text-orange-600 mt-0.5">{formatCurrency(totalEntrance)}</p>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-stone-200 flex items-center justify-between">
            <p className="text-xs text-stone-500">Est. Day Cost</p>
            <p className="text-sm font-bold text-violet-700">{formatCurrency(dayTotal)}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main ItineraryDayCard ────────────────────────────────────────────────────

interface ItineraryDayCardProps {
  dayNumber: number
  totalDays: number
  date: string | null
  stops: GeneratedStop[]
  startingLocation?: string
  isExpanded: boolean
  onToggle: () => void
  cottageState?: CottageState
  editState?: EditState
}

export function ItineraryDayCard({
  dayNumber,
  totalDays,
  date,
  stops,
  startingLocation,
  isExpanded,
  onToggle,
  cottageState,
  editState,
}: ItineraryDayCardProps) {
  if (!isExpanded) {
    return (
      <CollapsedDayRow
        dayNumber={dayNumber}
        stops={stops}
        date={date}
        onClick={onToggle}
      />
    )
  }

  return (
    <ExpandedDay
      dayNumber={dayNumber}
      totalDays={totalDays}
      date={date}
      stops={stops}
      startingLocation={startingLocation}
      onCollapse={onToggle}
      cottageState={cottageState}
      editState={editState}
    />
  )
}
