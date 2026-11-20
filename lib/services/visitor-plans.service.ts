import { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"

/**
 * Saved itineraries without accounts (#241, #242). A saved itinerary is an Itinerary row with no
 * owner; its unguessable shareToken is the private key — whoever has it can open it (and save it
 * again). The visitor's browser keeps the keys of their saved itineraries, and a recovery link
 * carries them to another device. Only itineraries the visitor chose to share, and that they made
 * or changed themselves, appear in Explore Other Itineraries.
 */
/** The planner's state, so a saved itinerary reopens exactly as it was. */
export interface PlanSnapshot {
  version: 1
  mode: "auto" | "custom"
  theme: string
  /** Travel priority chosen in the planner (#162) */
  priority?: "SAVE_MONEY" | "SAVE_TIME"
  tripDetails: TripDetailsInput
  picks: { spotId: string; dayNumber: number }[]
  itinerary: GeneratedItinerary
}

export type VisitorSnapshot = PlanSnapshot & {
  /** Made with Choose My Tourist Spots, or a ready-made plan the visitor changed (#242 §2) */
  customized?: boolean
  /** Started from another visitor's shared itinerary (Use This Itinerary) */
  basedOn?: string | null
}

const SUMMARY = {
  shareToken: true, name: true, numberOfDays: true, groupSize: true, isPublic: true, createdAt: true, updatedAt: true,
  stops: { select: { dayNumber: true, order: true, spot: { select: { name: true, slug: true, coverImage: true } } }, orderBy: [{ dayNumber: "asc" }, { order: "asc" }] },
} satisfies Prisma.ItinerarySelect

export type VisitorPlanSummary = Prisma.ItineraryGetPayload<{ select: typeof SUMMARY }>

function fields(name: string, share: boolean, snapshot: VisitorSnapshot) {
  const g = snapshot.itinerary
  const start = new Date(`${g.startDate}T00:00:00`)
  const end = new Date(start); end.setDate(end.getDate() + g.numberOfDays - 1)
  return {
    name, planStatus: "SAVED" as const, theme: g.theme as Prisma.ItineraryCreateInput["theme"], startDate: start, endDate: end,
    startingLocation: g.startingLocation, numberOfDays: g.numberOfDays, groupSize: g.groupSize,
    adultCount: g.adultCount, childCount: g.childCount, seniorCount: g.seniorCount, budget: g.budget,
    includeMeals: !!snapshot.tripDetails.includeMeals, pace: g.pace,
    totalEntranceCost: g.totalEntranceCost, totalTransportCost: g.totalTransportCost, totalMealCost: g.totalMealCost,
    totalEstimatedCost: g.totalEstimatedCost, budgetStatus: g.budgetStatus,
    generationNotes: g.generationNotes.join("\n") || null,
    // Only an itinerary the visitor made or changed may be shared (#242 §9)
    isPublic: share && !!snapshot.customized,
    snapshot: snapshot as unknown as Prisma.InputJsonValue,
  }
}

function stopRows(snapshot: VisitorSnapshot) {
  return snapshot.itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : []))).map((s) => ({
    spotId: s.spot.id, dayNumber: s.dayNumber, order: s.order, estimatedArrivalTime: s.estimatedArrivalTime,
    estimatedDurationMinutes: s.estimatedDurationMinutes, entranceCost: s.entranceCost,
    transportCostFromPrevious: s.transportCostFromPrevious, distanceFromPreviousKm: s.distanceFromPreviousKm,
  }))
}

/** Save a finalized itinerary; saving again with its key updates the same one (no duplicates). */
export async function saveVisitorPlan(data: { key?: string | null; name: string; share: boolean; snapshot: VisitorSnapshot }) {
  const f = fields(data.name, data.share, data.snapshot)
  if (data.key) {
    const own = await prisma.itinerary.findFirst({ where: { shareToken: data.key, userId: null, snapshot: { not: Prisma.DbNull } }, select: { id: true, shareToken: true } })
    if (own) {
      await prisma.$transaction([
        prisma.itineraryStop.deleteMany({ where: { itineraryId: own.id } }),
        prisma.itinerary.update({ where: { id: own.id }, data: { ...f, stops: { create: stopRows(data.snapshot) } } }),
      ])
      return own.shareToken
    }
  }
  const created = await prisma.itinerary.create({ data: { ...f, stops: { create: stopRows(data.snapshot) } }, select: { shareToken: true } })
  return created.shareToken
}

/** A saved itinerary by its private key. */
export async function getVisitorPlan(key: string) {
  const it = await prisma.itinerary.findFirst({
    where: { shareToken: key, userId: null, planStatus: "SAVED", snapshot: { not: Prisma.DbNull } },
    select: { shareToken: true, name: true, isPublic: true, snapshot: true },
  })
  return it ? { key: it.shareToken, name: it.name, isPublic: it.isPublic, snapshot: it.snapshot as unknown as VisitorSnapshot } : null
}

/** The visitor's saved itineraries, for My Saved Itineraries (by the keys their browser keeps). */
export async function getVisitorPlanSummaries(keys: string[]) {
  if (!keys.length) return []
  return prisma.itinerary.findMany({
    where: { shareToken: { in: keys.slice(0, 50) }, userId: null, planStatus: "SAVED", snapshot: { not: Prisma.DbNull } },
    select: SUMMARY,
    orderBy: { updatedAt: "desc" },
  })
}
