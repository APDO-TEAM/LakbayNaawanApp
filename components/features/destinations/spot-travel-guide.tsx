import Link from "next/link"
import { ArrowDown, CalendarPlus, Clock, MapPin, Signpost } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { TRAVEL_GUIDE_START } from "@/lib/validations/spot-travel-guide.schema"
import { fareLabel, stepFare } from "@/lib/utils/travel-guide-fares"
import type { getActiveTravelGuideForSpot } from "@/lib/services/spot-travel-guide.service"

type Guide = NonNullable<Awaited<ReturnType<typeof getActiveTravelGuideForSpot>>>

/**
 * Travel Guide (How to Get Here) in the spot page's sidebar (#164): text-only rides from
 * Naawan Bus Terminal with ↓ between them, each fare, the total and the travel time — then
 * Plan My Itinerary, which opens the planner with this spot already chosen.
 */
export function SpotTravelGuide({ guide, spotName, spotSlug }: { guide: Guide | null; spotName: string; spotSlug: string }) {
  return (
    <div className="space-y-3">
      <section id="travel-guide" aria-label="Travel Guide" className="scroll-mt-32 rounded-2xl border border-stone-100 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2.5 font-bold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><Signpost className="h-4 w-4" /></span>
          Travel Guide <span className="font-medium text-stone-500">(How to Get Here)</span>
        </h2>
        {!guide ? (
          <p className="mt-4 rounded-xl border border-stone-100 bg-stone-50 px-4 py-5 text-center text-sm text-stone-500">Travel Guide Not Available</p>
        ) : (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Starting Point</p>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-900"><MapPin className="h-3.5 w-3.5 text-emerald-600" />{TRAVEL_GUIDE_START}</p>
            <ol aria-label="Travel steps" className="mt-3">
              {guide.steps.map((s) => (
                <li key={s.id}>
                  <Arrow />
                  <div className="rounded-xl border border-stone-100 bg-stone-50 px-4 py-3">
                    <p className="font-semibold text-stone-900">{s.instruction || `Ride a ${TRANSPORT_TYPE_LABELS[s.transportType]}`}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-stone-600">From {s.boardingLocation} to {s.dropOffLocation}.</p>
                    <p className="mt-1 text-sm text-stone-700">Fare: <span className={stepFare(s) == null ? "text-amber-700" : "font-semibold"}>{fareLabel(stepFare(s))}</span></p>
                  </div>
                </li>
              ))}
              <li>
                <Arrow />
                <p className="rounded-xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-800">Arrive at {spotName}</p>
              </li>
            </ol>
            <dl className="mt-4 space-y-1.5 border-t border-stone-100 pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="font-semibold text-stone-700">Total Fare</dt>
                <dd className={guide.totalFare == null ? "text-amber-700" : "font-bold text-stone-900"}>{fareLabel(guide.totalFare)}</dd>
              </div>
              {guide.estimatedTravelTime && (
                <div className="flex justify-between gap-3">
                  <dt className="flex items-center gap-1.5 font-semibold text-stone-700"><Clock className="h-3.5 w-3.5" />Estimated Travel Time</dt>
                  <dd className="text-right text-stone-900">{guide.estimatedTravelTime}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </section>
      <Button asChild className="h-11 w-full rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
        <Link href={`/itinerary?spot=${encodeURIComponent(spotSlug)}`}>
          <CalendarPlus className="mr-2 h-4 w-4" />Plan My Itinerary
        </Link>
      </Button>
    </div>
  )
}

function Arrow() {
  return <ArrowDown aria-hidden className="mx-auto my-1.5 h-4 w-4 text-emerald-600" />
}
