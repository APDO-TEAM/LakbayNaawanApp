import Image from "next/image"
import Link from "next/link"
import { Clock, MapPin, Bus, ArrowRight } from "lucide-react"
import { formatCurrency } from "@/lib/utils/format"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

interface ItineraryStopCardProps {
  stop: GeneratedStop
  stopNumber: number
  showTransport: boolean
  isLast: boolean
}

export function ItineraryStopCard({ stop, stopNumber, showTransport }: ItineraryStopCardProps) {
  const { spot } = stop
  const stopTotal = stop.entranceCost + (showTransport ? stop.transportCostFromPrevious : 0)

  return (
    <div className="flex items-start gap-3">
      {/* Timeline number circle */}
      <div className="flex flex-col items-center shrink-0 pt-1">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500 text-white text-sm font-bold shadow-md z-10 relative">
          {stopNumber}
        </div>
      </div>

      {/* Card */}
      <div className="flex-1 bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
        {/* Cover image */}
        <div className="relative h-[120px] w-full bg-stone-100">
          {spot.coverImage ? (
            <Image
              src={spot.coverImage}
              alt={spot.name}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 600px"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ backgroundColor: (spot.category?.color ?? "#10b981") + "22" }}
            >
              <MapPin
                className="h-8 w-8 opacity-30"
                style={{ color: spot.category?.color ?? "#10b981" }}
              />
            </div>
          )}
          {/* Category badge top-left */}
          {spot.category && (
            <div className="absolute top-2 left-2">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm"
                style={{ backgroundColor: spot.category.color }}
              >
                {spot.category.name}
              </span>
            </div>
          )}
          {/* Time badge top-right */}
          <div className="absolute top-2 right-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/50 text-white text-[11px] font-semibold px-2.5 py-0.5 backdrop-blur-sm">
              <Clock className="h-3 w-3" />
              {stop.estimatedArrivalTime}
            </span>
          </div>
        </div>

        {/* Card body */}
        <div className="p-4 space-y-3">
          {/* Name */}
          <div>
            <h4 className="font-bold text-stone-900 leading-tight">
              <Link href={`/destinations/${spot.slug}`} className="hover:text-violet-700 transition-colors">
                {spot.name}
              </Link>
            </h4>
            <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
              <MapPin className="h-3 w-3 shrink-0" />
              {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
            </p>
          </div>

          {/* Duration */}
          <div className="flex items-center gap-1.5 text-xs text-stone-600">
            <Clock className="h-3.5 w-3.5 text-violet-500" />
            <span>{stop.estimatedDurationMinutes} minutes visit</span>
          </div>

          {/* Distance + Travel metrics */}
          {showTransport && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-blue-50 border border-blue-100 px-3 py-2 text-center">
                <p className="text-[10px] text-stone-500 font-medium uppercase tracking-wide">Distance</p>
                <p className="text-sm font-bold text-blue-700">
                  {stop.distanceFromPreviousKm != null ? `${stop.distanceFromPreviousKm.toFixed(1)} km` : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-violet-50 border border-violet-100 px-3 py-2 text-center">
                <p className="text-[10px] text-stone-500 font-medium uppercase tracking-wide">Travel</p>
                <p className="text-sm font-bold text-violet-700">~15 min</p>
              </div>
            </div>
          )}

          {/* Cost breakdown */}
          <div className="rounded-xl border border-stone-100 bg-stone-50 p-3 space-y-2">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Cost Breakdown</p>

            {showTransport && (
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 text-stone-600">
                  <Bus className="h-3.5 w-3.5 text-blue-500" />
                  <span>Transportation</span>
                </div>
                <span className="font-semibold text-stone-900">
                  {stop.transportCostFromPrevious > 0
                    ? formatCurrency(stop.transportCostFromPrevious)
                    : "FREE"}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-stone-600">
                <MapPin className="h-3.5 w-3.5 text-emerald-500" />
                <span>Entrance Fee</span>
              </div>
              <span className={`font-semibold ${stop.entranceCost === 0 ? "text-emerald-600" : "text-stone-900"}`}>
                {stop.entranceCost === 0 ? "FREE" : formatCurrency(stop.entranceCost)}
              </span>
            </div>

            <div className="border-t border-stone-200 pt-2 flex items-center justify-between text-sm">
              <span className="font-bold text-stone-700">Stop Total</span>
              <span className="font-bold text-orange-600">
                {formatCurrency(stopTotal)}
              </span>
            </div>
          </div>

          {stop.notes && (
            <p className="text-xs text-stone-500 leading-relaxed line-clamp-2 italic">{stop.notes}</p>
          )}

          {/* Next stop link */}
          <div className="flex justify-end">
            <Link
              href={`/destinations/${spot.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800 transition-colors"
            >
              Next stop
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
