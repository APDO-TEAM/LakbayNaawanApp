import Image from "next/image"
import Link from "next/link"
import { Clock, MapPin, Banknote, Bus } from "lucide-react"
import { formatCurrency } from "@/lib/utils/format"
import type { GeneratedStop } from "@/lib/services/itinerary.service"

interface ItineraryStopCardProps {
  stop: GeneratedStop
  showTransport: boolean
}

export function ItineraryStopCard({ stop, showTransport }: ItineraryStopCardProps) {
  const { spot } = stop

  return (
    <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
      <div className="flex gap-4 p-4">
        {/* Stop number */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
            {stop.order}
          </div>
          <div className="flex-1 w-0.5 bg-stone-200 min-h-4" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex gap-3 mb-3">
            {/* Thumbnail */}
            <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl overflow-hidden bg-stone-100">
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
                  <MapPin
                    className="h-6 w-6 opacity-40"
                    style={{ color: spot.category?.color ?? "#10b981" }}
                  />
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              {spot.category && (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold text-white mb-1"
                  style={{ backgroundColor: spot.category.color }}
                >
                  {spot.category.name}
                </span>
              )}
              <h4 className="font-semibold text-stone-900 leading-tight">
                <Link href={`/destinations/${spot.slug}`} className="hover:text-emerald-700 transition-colors">
                  {spot.name}
                </Link>
              </h4>
              <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                <MapPin className="h-3 w-3 shrink-0" />
                {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
              </p>
            </div>
          </div>

          {/* Timing + cost badges */}
          <div className="flex flex-wrap gap-2 mb-2">
            <div className="flex items-center gap-1 rounded-lg bg-stone-50 border border-stone-100 px-2.5 py-1 text-xs text-stone-600">
              <Clock className="h-3 w-3 text-emerald-600" />
              {stop.estimatedArrivalTime} · ~{stop.estimatedDurationMinutes}min
            </div>
            {stop.entranceCost > 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-stone-50 border border-stone-100 px-2.5 py-1 text-xs text-stone-600">
                <Banknote className="h-3 w-3 text-emerald-600" />
                {formatCurrency(stop.entranceCost)}
              </div>
            )}
            {stop.entranceCost === 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-100 px-2.5 py-1 text-xs text-emerald-700">
                <Banknote className="h-3 w-3" />
                Free Entrance
              </div>
            )}
            {showTransport && stop.transportCostFromPrevious > 0 && (
              <div className="flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-100 px-2.5 py-1 text-xs text-sky-700">
                <Bus className="h-3 w-3" />
                +{formatCurrency(stop.transportCostFromPrevious)} travel
                {stop.distanceFromPreviousKm && (
                  <span className="text-sky-500"> · {stop.distanceFromPreviousKm}km</span>
                )}
              </div>
            )}
          </div>

          {stop.notes && (
            <p className="text-xs text-stone-500 leading-relaxed line-clamp-2">{stop.notes}</p>
          )}
        </div>
      </div>
    </div>
  )
}
