import { prisma } from "@/lib/db/prisma"
import { NAAWAN_BUS_TERMINAL_SLUG, recalculateItinerary, startsAtHub, type GeneratedItinerary } from "@/lib/services/itinerary.service"
import { baseStopDurationMinutes, estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { optimizeRoute, type Leg, type OptStop, type Priority } from "@/lib/services/route-optimizer"
import { haversineKm } from "@/lib/utils/geo"
import type { GenerateItineraryInput } from "@/lib/validations/itinerary.schema"

// "Choose My Tourist Spots" (#162): the tourist picks the places, the system picks the order from
// registered fares, travel times and opening hours, then the usual itinerary engine prices and
// schedules it. Every selected spot is kept; anything that doesn't fit is explained, not dropped.

export const PRIORITY_LABELS: Record<Priority, string> = { SAVE_MONEY: "Save Money", SAVE_TIME: "Save Time" }

export async function planFromSpots(input: { spotIds: string[]; tripDetails: GenerateItineraryInput; priority: Priority }): Promise<GeneratedItinerary> {
  const t = input.tripDetails
  const [spots, hub] = await Promise.all([
    prisma.touristSpot.findMany({
      where: { id: { in: input.spotIds }, status: "PUBLISHED" },
      select: { id: true, name: true, lat: true, lng: true, openingTime: true, closingTime: true },
    }),
    prisma.touristSpot.findFirst({ where: { slug: NAAWAN_BUS_TERMINAL_SLUG }, select: { id: true, lat: true, lng: true } }),
  ])
  const atHub = startsAtHub(t.startingLat, t.startingLng, hub)
  const start = atHub && hub
    ? { id: hub.id, lat: hub.lat, lng: hub.lng }
    : { id: null, lat: t.startingLat ?? hub?.lat ?? 8.4335, lng: t.startingLng ?? hub?.lng ?? 124.2925 }

  const ids = [...spots.map((s) => s.id), ...(hub ? [hub.id] : [])]
  const routes = await prisma.transportRoute.findMany({
    where: { isActive: true, fromSpotId: { in: ids }, toSpotId: { in: ids } },
    select: { fromSpotId: true, toSpotId: true, fare: true, isBidirectional: true },
  })
  const fareFor = (from: string | null, to: string): number | null => {
    if (!from) return null // the tourist's own pin isn't a registered stop, so no registered fare
    const direct = routes.filter((r) => r.fromSpotId === from && r.toSpotId === to).map((r) => r.fare)
    if (direct.length) return Math.min(...direct)
    const reverse = routes.filter((r) => r.isBidirectional && r.fromSpotId === to && r.toSpotId === from).map((r) => r.fare)
    return reverse.length ? Math.min(...reverse) : null
  }
  const leg = (from: { id: string | null; lat: number; lng: number }, to: OptStop): Leg => ({
    // Own vehicle: no fare to compare, only time
    fare: t.hasOwnVehicle ? 0 : fareFor(from.id, to.id),
    minutes: estimateTravelMinutes(haversineKm(from.lat, from.lng, to.lat, to.lng)),
  })

  const visit = baseStopDurationMinutes(t.pace ?? "BALANCED")
  const result = optimizeRoute({
    start,
    stops: spots.map((s) => ({ ...s, visitMinutes: visit })),
    days: t.numberOfDays,
    priority: input.priority,
    leg,
  })

  const arrangement = result.days.flatMap((day, d) => day.map((spotId, i) => ({ spotId, dayNumber: d + 1, order: i + 1, selectedActivityIds: [] })))
  const itinerary = await recalculateItinerary({ tripDetails: t, arrangement, mealSelections: [], accommodationSelections: [] })

  const notes = [
    `Visiting order chosen for ${PRIORITY_LABELS[input.priority]}: ${input.priority === "SAVE_MONEY" ? "registered fares are compared first, then travel time" : "travel time is compared first, then registered fares"}.`,
    ...(result.unknownFares && !t.hasOwnVehicle ? [`${result.unknownFares} ride${result.unknownFares !== 1 ? "s have" : " has"} no registered fare, so this can't be confirmed as the cheapest route.`] : []),
    ...result.warnings,
    ...(spots.length < input.spotIds.length ? ["Some selected spots are no longer published and were left out."] : []),
  ]
  return { ...itinerary, generationNotes: [...notes, ...itinerary.generationNotes] }
}
