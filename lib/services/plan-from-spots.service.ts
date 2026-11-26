import { prisma } from "@/lib/db/prisma"
import { NAAWAN_BUS_TERMINAL_SLUG, recalculateItinerary, startsAtHub, type GeneratedItinerary } from "@/lib/services/itinerary.service"
import { baseStopDurationMinutes, estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { optimizeRoute, orderStops, type Leg, type OptStop, type RouteOrder } from "@/lib/services/route-optimizer"
import { haversineKm } from "@/lib/utils/geo"
import type { GenerateItineraryInput } from "@/lib/validations/itinerary.schema"

// The planners (#162, #265): the tourist picks the places and the Route Order Preference; the stops
// are arranged by distance from the Naawan Bus Terminal, then the usual itinerary engine prices and
// schedules the rides. Every selected spot is kept; anything that doesn't fit is explained, not dropped.

export const ROUTE_ORDER_LABELS: Record<RouteOrder, string> = { NEARBY_FIRST: "Nearby First", FARTHEST_FIRST: "Farthest First" }

export async function planFromSpots(input: { spotIds: string[]; tripDetails: GenerateItineraryInput; priority: RouteOrder }): Promise<GeneratedItinerary> {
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
    // Always measured from the Naawan Bus Terminal (#265)
    orderFrom: hub ? { lat: hub.lat, lng: hub.lng } : start,
    leg,
  })

  const arrangement = result.days.flatMap((day, d) => day.map((spotId, i) => ({ spotId, dayNumber: d + 1, order: i + 1, selectedActivityIds: [] })))
  const itinerary = await recalculateItinerary({ tripDetails: t, arrangement, mealSelections: [], accommodationSelections: [] })

  const notes = [
    `Route order: ${ROUTE_ORDER_LABELS[input.priority]} — destinations are arranged from ${input.priority === "NEARBY_FIRST" ? "nearest to farthest" : "farthest to nearest"} from Naawan Bus Terminal.`,
    ...(result.unknownFares && !t.hasOwnVehicle ? [`${result.unknownFares} ride${result.unknownFares !== 1 ? "s have" : " has"} no registered fare, so this can't be added to the transportation cost.`] : []),
    ...result.warnings,
    ...(spots.length < input.spotIds.length ? ["Some selected spots are no longer published and were left out."] : []),
  ]
  return { ...itinerary, generationNotes: [...notes, ...itinerary.generationNotes] }
}

/**
 * #317: the tourist chose the spots of each day. Every spot stays on its day; the Route Order Preference
 * (Nearby First / Farthest First, from the Naawan Bus Terminal) only arranges the stops within a day.
 */
export async function planFromDayPicks(input: { dayPicks: string[][]; tripDetails: GenerateItineraryInput; priority: RouteOrder; accommodationSelections?: { afterDayNumber: number; accommodationId: string }[] }): Promise<GeneratedItinerary> {
  const ids = input.dayPicks.flat()
  const [spots, hub] = await Promise.all([
    prisma.touristSpot.findMany({ where: { id: { in: ids }, status: "PUBLISHED" }, select: { id: true, lat: true, lng: true } }),
    prisma.touristSpot.findFirst({ where: { slug: NAAWAN_BUS_TERMINAL_SLUG }, select: { lat: true, lng: true } }),
  ])
  const t = input.tripDetails
  const from = hub ?? { lat: t.startingLat ?? 8.4335, lng: t.startingLng ?? 124.2925 }
  const byId = new Map(spots.map((s) => [s.id, s]))
  const arrangement = input.dayPicks.slice(0, t.numberOfDays).flatMap((day, d) =>
    orderStops(day.flatMap((id) => { const s = byId.get(id); return s ? [{ ...s, name: "", openingTime: null, closingTime: null, visitMinutes: 0 } as OptStop] : [] }), input.priority, from)
      .map((s, i) => ({ spotId: s.id, dayNumber: d + 1, order: i + 1, selectedActivityIds: [] })))
  const itinerary = await recalculateItinerary({ tripDetails: t, arrangement, mealSelections: [], accommodationSelections: input.accommodationSelections ?? [] })
  const notes = [
    `Route order: ${ROUTE_ORDER_LABELS[input.priority]} — each day's destinations are arranged from ${input.priority === "NEARBY_FIRST" ? "nearest to farthest" : "farthest to nearest"} from Naawan Bus Terminal.`,
    ...(spots.length < ids.length ? ["Some selected spots are no longer published and were left out."] : []),
  ]
  return { ...itinerary, generationNotes: [...notes, ...itinerary.generationNotes] }
}
