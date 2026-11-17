import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import type { GeneratedItinerary } from "@/lib/services/itinerary.service"
import type { TripDetailsInput } from "@/lib/validations/itinerary.schema"

// Tourist Account plans and Saved Places (#177). Plans are Itinerary rows owned by the tourist:
// a DRAFT keeps being edited, a SAVED plan is kept; saved plans whose last day has passed are
// Travel History. The planner's state is kept in `snapshot` so a plan reopens exactly as it was.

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

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }

const LIST_SELECT = {
  id: true, name: true, planStatus: true, startDate: true, endDate: true, numberOfDays: true, groupSize: true,
  totalEstimatedCost: true, budget: true, budgetStatus: true, updatedAt: true, createdAt: true,
  stops: { select: { spot: { select: { name: true, slug: true, coverImage: true } } }, orderBy: [{ dayNumber: "asc" }, { order: "asc" }] },
} satisfies Prisma.ItinerarySelect

export type PlanListItem = Prisma.ItineraryGetPayload<{ select: typeof LIST_SELECT }>

/** My Plans: drafts and saved plans that aren't finished trips yet, newest first. */
export async function getMyPlans(userId: string, filter: "all" | "draft" | "saved" = "all") {
  const today = startOfToday()
  const upcoming = { OR: [{ endDate: null }, { endDate: { gte: today } }] }
  const where: Prisma.ItineraryWhereInput =
    filter === "draft" ? { userId, planStatus: "DRAFT" }
    : filter === "saved" ? { userId, planStatus: "SAVED", ...upcoming }
    : { userId, OR: [{ planStatus: "DRAFT" }, { planStatus: "SAVED", ...upcoming }] }
  return prisma.itinerary.findMany({ where, select: LIST_SELECT, orderBy: { updatedAt: "desc" } })
}

/** Travel History: saved plans whose dates have passed. */
export async function getTravelHistory(userId: string) {
  return prisma.itinerary.findMany({
    where: { userId, planStatus: "SAVED", endDate: { lt: startOfToday() } },
    select: LIST_SELECT,
    orderBy: { endDate: "desc" },
  })
}

export async function getPlanCounts(userId: string) {
  const today = startOfToday()
  const [drafts, saved, completed, places] = await Promise.all([
    prisma.itinerary.count({ where: { userId, planStatus: "DRAFT" } }),
    prisma.itinerary.count({ where: { userId, planStatus: "SAVED", OR: [{ endDate: null }, { endDate: { gte: today } }] } }),
    prisma.itinerary.count({ where: { userId, planStatus: "SAVED", endDate: { lt: today } } }),
    prisma.savedPlace.count({ where: { userId } }),
  ])
  return { plans: drafts + saved, drafts, saved, completed, places }
}

/** The tourist's own plan with its planner state, or null. */
export async function getOwnPlan(userId: string, id: string) {
  const plan = await prisma.itinerary.findFirst({ where: { id, userId }, select: { id: true, name: true, planStatus: true, snapshot: true } })
  if (!plan?.snapshot) return null
  return { id: plan.id, name: plan.name, planStatus: plan.planStatus, snapshot: plan.snapshot as unknown as PlanSnapshot }
}

/** Creates or updates the tourist's plan from the planner. Returns its id. */
export async function savePlan(userId: string, data: { id?: string; name: string; planStatus: "DRAFT" | "SAVED"; snapshot: PlanSnapshot }) {
  const { itinerary: g, tripDetails: t } = data.snapshot
  const start = new Date(`${g.startDate}T00:00:00`)
  const end = new Date(start); end.setDate(end.getDate() + g.numberOfDays - 1)
  const stops = g.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : [])))
  const fields = {
    name: data.name, planStatus: data.planStatus, theme: g.theme, startDate: start, endDate: end,
    startingLocation: g.startingLocation, numberOfDays: g.numberOfDays, groupSize: g.groupSize,
    adultCount: g.adultCount, childCount: g.childCount, seniorCount: g.seniorCount, budget: g.budget,
    includeMeals: !!t.includeMeals, pace: g.pace,
    totalEntranceCost: g.totalEntranceCost, totalTransportCost: g.totalTransportCost, totalMealCost: g.totalMealCost,
    totalEstimatedCost: g.totalEstimatedCost, budgetStatus: g.budgetStatus,
    generationNotes: g.generationNotes.join("\n") || null, isPublic: false,
    snapshot: data.snapshot as unknown as Prisma.InputJsonValue,
  }
  const stopRows = stops.map((s) => ({
    spotId: s.spot.id, dayNumber: s.dayNumber, order: s.order, estimatedArrivalTime: s.estimatedArrivalTime,
    estimatedDurationMinutes: s.estimatedDurationMinutes, entranceCost: s.entranceCost,
    transportCostFromPrevious: s.transportCostFromPrevious, distanceFromPreviousKm: s.distanceFromPreviousKm,
  }))
  if (data.id) {
    const own = await prisma.itinerary.findFirst({ where: { id: data.id, userId }, select: { id: true } })
    if (own) {
      await prisma.$transaction([
        prisma.itineraryStop.deleteMany({ where: { itineraryId: own.id } }),
        prisma.itinerary.update({ where: { id: own.id }, data: { ...fields, stops: { create: stopRows } } }),
      ])
      return own.id
    }
  }
  const created = await prisma.itinerary.create({ data: { ...fields, userId, stops: { create: stopRows } }, select: { id: true } })
  return created.id
}

export async function deletePlan(userId: string, id: string) {
  const r = await prisma.itinerary.deleteMany({ where: { id, userId } })
  return r.count > 0
}

// ─── Saved Places ────────────────────────────────────────────────────────────

export async function getSavedPlaces(userId: string) {
  return prisma.savedPlace.findMany({
    where: { userId, spot: { status: "PUBLISHED" } },
    select: { id: true, createdAt: true, spot: { select: { id: true, name: true, slug: true, coverImage: true, barangay: true, category: { select: { name: true } } } } },
    orderBy: { createdAt: "desc" },
  })
}

export async function getSavedSpotIds(userId: string) {
  return new Set((await prisma.savedPlace.findMany({ where: { userId }, select: { spotId: true } })).map((s) => s.spotId))
}

/** Saves or removes a published tourist spot; returns whether it is saved now. */
export async function setSavedPlace(userId: string, spotId: string, saved: boolean) {
  if (!saved) {
    await prisma.savedPlace.deleteMany({ where: { userId, spotId } })
    return false
  }
  const spot = await prisma.touristSpot.findFirst({ where: { id: spotId, status: "PUBLISHED" }, select: { id: true } })
  if (!spot) return false
  await prisma.savedPlace.upsert({ where: { userId_spotId: { userId, spotId } }, create: { userId, spotId }, update: {} })
  return true
}
