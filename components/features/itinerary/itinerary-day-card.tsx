"use client"

import { useState } from "react"
import { MapPin, Clock, CheckCircle2, Navigation } from "lucide-react"
import { ItineraryStopCard } from "./itinerary-stop-card"
import type { GeneratedStop } from "@/lib/services/itinerary.service"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

interface ItineraryDayCardProps {
  dayNumber: number
  totalDays: number
  date: string | null
  stops: GeneratedStop[]
  startingLocation?: string
  dayBudget?: number
  groupSize?: number
}

function getDayLabel(startDate: string | null, dayNumber: number): { short: string; full: string } {
  if (!startDate) return { short: `Day ${dayNumber}`, full: `Day ${dayNumber}` }
  try {
    const d = new Date(startDate)
    d.setDate(d.getDate() + dayNumber - 1)
    return {
      short: d.toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" }),
      full: d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" }),
    }
  } catch {
    return { short: `Day ${dayNumber}`, full: `Day ${dayNumber}` }
  }
}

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
        const count = stopsByDay[day]?.length ?? 0
        const active = day === selectedDay
        return (
          <button
            key={day}
            type="button"
            onClick={() => onSelect(day)}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap transition-all duration-150 shrink-0",
              active
                ? "bg-violet-600 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-600 hover:border-violet-300 hover:text-violet-700"
            )}
          >
            Day {day}
            <span className={cn(
              "inline-flex items-center justify-center h-5 w-5 rounded-full text-xs font-bold",
              active ? "bg-white/25 text-white" : "bg-stone-100 text-stone-500"
            )}>
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function ItineraryDayCard({
  dayNumber,
  totalDays,
  date,
  stops,
  startingLocation,
  dayBudget,
  groupSize = 1,
}: ItineraryDayCardProps) {
  const { short: dateShort } = getDayLabel(date, dayNumber)
  const totalDistance = stops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0)
  const totalTravelMinutes = stops.reduce((sum) => sum + 15, 0) // rough estimate

  return (
    <div className="space-y-4">
      {/* Purple gradient header */}
      <div className="rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 p-5 text-white">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-violet-200 text-xs font-semibold uppercase tracking-wide mb-1">
              Day {dayNumber} of {totalDays}
            </p>
            <p className="text-2xl font-bold leading-tight">{dateShort}</p>
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-violet-100">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {stops.length} destination{stops.length !== 1 ? "s" : ""}
              </span>
              <span className="flex items-center gap-1.5">
                <Navigation className="h-3.5 w-3.5" />
                {totalDistance.toFixed(1)} km
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                ~{totalTravelMinutes} min travel
              </span>
            </div>
          </div>
          {dayBudget !== undefined && (
            <div className="shrink-0 rounded-xl bg-white/20 backdrop-blur-sm px-4 py-3 text-right">
              <p className="text-violet-200 text-[11px] font-medium">Day Budget</p>
              <p className="font-bold text-white text-lg">{formatCurrency(dayBudget)}</p>
              <p className="text-violet-200 text-[11px]">for {groupSize} traveler{groupSize !== 1 ? "s" : ""}</p>
            </div>
          )}
        </div>
      </div>

      {/* Journey Starts Here */}
      {startingLocation && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100">
              <MapPin className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="inline-flex items-center rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold px-2.5 py-0.5">
                  Journey Starts Here
                </span>
                <span className="inline-flex items-center rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold px-2.5 py-0.5">
                  8:00 AM
                </span>
              </div>
              <p className="font-bold text-stone-900">{startingLocation}</p>
              <p className="text-xs text-stone-500 mt-0.5">
                Your adventure begins from this point. Make sure to arrive on time!
              </p>
              <div className="flex gap-2 mt-2 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 text-green-700 text-[11px] font-semibold px-2.5 py-0.5">
                  <CheckCircle2 className="h-3 w-3" />
                  Ready to depart
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold px-2.5 py-0.5">
                  Starting coordinates
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stop cards with timeline */}
      <div className="relative">
        {/* Vertical timeline line */}
        {stops.length > 1 && (
          <div className="absolute left-[18px] top-7 bottom-7 w-0.5 bg-gradient-to-b from-orange-400 via-orange-300 to-orange-200 z-0" />
        )}
        <div className="space-y-3 relative z-10">
          {stops.map((stop: GeneratedStop, idx: number) => (
            <ItineraryStopCard
              key={stop.spot.id}
              stop={stop}
              stopNumber={idx + 1}
              showTransport={idx > 0}
              isLast={idx === stops.length - 1}
            />
          ))}
        </div>
      </div>

      {/* End of Day */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <div className="inline-flex items-center rounded-full bg-emerald-200 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 mb-1">
              Day {dayNumber} Complete
            </div>
            <p className="text-xs text-emerald-700">
              End of your itinerary for this day! Return to your accommodation or continue exploring.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
