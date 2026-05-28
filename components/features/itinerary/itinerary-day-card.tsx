import { CalendarDays } from "lucide-react"
import { ItineraryStopCard } from "./itinerary-stop-card"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

interface ItineraryDayCardProps {
  dayNumber: number
  date: string | null
  stops: GeneratedStop[]
}

function getDateLabel(startDate: string | null, dayNumber: number): string {
  if (!startDate) return `Day ${dayNumber}`
  try {
    const d = new Date(startDate)
    d.setDate(d.getDate() + dayNumber - 1)
    return d.toLocaleDateString("en-PH", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
  } catch {
    return `Day ${dayNumber}`
  }
}

export function ItineraryDayCard({ dayNumber, date, stops }: ItineraryDayCardProps) {
  const dateLabel = getDateLabel(date, dayNumber)

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white text-sm font-bold shrink-0">
          {dayNumber}
        </div>
        <div>
          <p className="font-semibold text-stone-900 text-base">Day {dayNumber}</p>
          <p className="text-xs text-stone-500 flex items-center gap-1">
            <CalendarDays className="h-3 w-3" />
            {dateLabel}
          </p>
        </div>
      </div>

      <div className="space-y-2 pl-5 border-l-2 border-emerald-100">
        {stops.map((stop: GeneratedStop, idx: number) => (
          <ItineraryStopCard
            key={stop.spot.id}
            stop={stop}
            showTransport={idx > 0}
          />
        ))}
      </div>
    </div>
  )
}
