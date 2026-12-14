import { recalculateItinerary } from "@/lib/services/itinerary.service"
import { allCheckins, allMeals, allStops } from "@/lib/services/itinerary-timeline"
import { withRegisteredRide } from "@/lib/services/planner-options.service"
import { recalculateItinerarySchema } from "@/lib/validations/itinerary.schema"
import type { VisitorSnapshot } from "@/lib/services/visitor-plans.service"

/**
 * #334: a saved or shared itinerary is stored as a snapshot, but it opens with the latest data — the
 * same destinations, days, order, times, activities, meals and stays, re-priced and re-timed with the
 * current fares, fees, routes and the Admin's current travel instructions. A snapshot that can no
 * longer be recalculated (e.g. every destination was removed) opens as it was saved.
 */
export async function refreshSnapshot<T extends VisitorSnapshot>(snapshot: T): Promise<T> {
  const it = snapshot.itinerary
  if (!it?.days?.length || !snapshot.tripDetails) return snapshot
  const parsed = recalculateItinerarySchema.safeParse({
    tripDetails: { ...snapshot.tripDetails, budget: it.budget, theme: it.theme },
    arrangement: allStops(it.days).map((s) => ({
      spotId: s.spot.id, dayNumber: s.dayNumber, order: s.order, selectedActivityIds: s.selectedActivityIds,
      notes: s.notes ?? undefined, arrivalTime: s.fixedArrivalTime ?? undefined, durationMinutes: s.customDurationMinutes ?? undefined,
    })),
    mealSelections: allMeals(it.days).flatMap((m) => (m.dining.diningId ? [{ dayNumber: m.dining.dayNumber, meal: m.meal, diningId: m.dining.diningId }] : [])),
    accommodationSelections: allCheckins(it.days).map((c) => ({ afterDayNumber: c.afterDayNumber, accommodationId: c.accommodation.id })),
  })
  if (!parsed.success) return snapshot
  try {
    const fresh = await recalculateItinerary({ ...parsed.data, tripDetails: await withRegisteredRide(parsed.data.tripDetails) })
    if (!fresh.days.some((d) => d.timeline.some((e) => e.type === "STOP"))) return snapshot
    return { ...snapshot, itinerary: { ...fresh, status: it.status } }
  } catch {
    return snapshot
  }
}
