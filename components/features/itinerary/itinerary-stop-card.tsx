import type { ReactNode } from "react"
import Image from "@/components/shared/safe-image"
import Link from "next/link"
import { MapPin, Clock } from "lucide-react"
import { formatCurrency } from "@/lib/utils/format"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

export function formatDurationHrs(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hrs = minutes / 60
  return Number.isInteger(hrs) ? `${hrs} hr${hrs !== 1 ? "s" : ""}` : `${hrs.toFixed(1)} hrs`
}

interface ItineraryStopCardProps {
  stop: GeneratedStop
  stopNumber: number
  departureTime: string
  /** Draft edit controls (Change Destination, more options), shown under the fee. */
  actions?: ReactNode
}

export function ItineraryStopCard({ stop, departureTime, actions }: ItineraryStopCardProps) {
  const { spot } = stop

  return (
    <div className="flex gap-0 bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
      {/* Thumbnail */}
      <div className="relative w-20 shrink-0 self-stretch min-h-[96px]">
        {spot.coverImage ? (
          <Image
            src={spot.coverImage}
            alt={spot.name}
            fill
            className="object-cover"
            sizes="80px"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ backgroundColor: (spot.category?.color ?? "#10b981") + "22" }}
          >
            <MapPin className="h-6 w-6 opacity-30" style={{ color: spot.category?.color ?? "#10b981" }} />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 py-3 px-3 flex gap-2 items-start">
        <div className="flex-1 min-w-0">
          {spot.category && (
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold text-white mb-1"
              style={{ backgroundColor: spot.category.color }}
            >
              {spot.category.name}
            </span>
          )}
          <h4 className="font-bold text-stone-900 text-sm leading-tight">
            <Link href={`/destinations/${spot.slug}`} className="hover:text-emerald-700 transition-colors">
              {spot.name}
            </Link>
          </h4>
          <p className="text-xs text-stone-400 mt-0.5 flex items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" />
            {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
          </p>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-2 text-xs text-stone-500">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-blue-400" />
              Arrival: <span className="font-semibold text-stone-700 ml-0.5">{stop.estimatedArrivalTime}</span>
            </span>
            <span>
              Visit: <span className="font-semibold text-stone-700">{formatDurationHrs(stop.estimatedDurationMinutes)}</span>
            </span>
            <span>
              Departure: <span className="font-semibold text-stone-700">{departureTime}</span>
            </span>
          </div>
        </div>

        {/* Entrance fee */}
        <div className="shrink-0 flex flex-col items-end gap-2 pt-0.5">
          <div className="text-right">
            <p className="text-[10px] text-stone-400 font-medium uppercase tracking-wide">Entrance Fee</p>
            <p className={`text-sm font-bold mt-0.5 ${stop.entranceCost === 0 ? "text-emerald-600" : "text-orange-600"}`}>
              {stop.entranceCost === 0 ? "FREE" : formatCurrency(stop.entranceCost)}
            </p>
          </div>
          {actions && <div className="flex items-center gap-1">{actions}</div>}
        </div>
      </div>
    </div>
  )
}
