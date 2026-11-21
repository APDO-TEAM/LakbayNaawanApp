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
  /** Route Order Preference (#265); older saved plans may still say SAVE_MONEY / SAVE_TIME (#162) */
  priority?: "NEARBY_FIRST" | "FARTHEST_FIRST" | "SAVE_MONEY" | "SAVE_TIME"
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

/**
 * Save a finalized itinerary as a new record. Never updates another one: a shared itinerary's key is
 * public, so saving must not be able to overwrite it (#242). The page hides Save once saved, so the
 * same plan isn't saved twice; a changed plan is a new copy.
 */
export async function saveVisitorPlan(data: { name: string; share: boolean; snapshot: VisitorSnapshot }) {
  const created = await prisma.itinerary.create({ data: { ...fields(data.name, data.share, data.snapshot), stops: { create: stopRows(data.snapshot) } }, select: { shareToken: true } })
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

// ── Explore Other Itineraries (#242) ─────────────────────────────────────────
// Only itineraries the visitor saved AND chose to share — never unsaved, private, or untouched ready-made ones
const SHARED_WHERE = { userId: null, planStatus: "SAVED", isPublic: true, snapshot: { not: Prisma.DbNull } } satisfies Prisma.ItineraryWhereInput

export type SharedSort = "recent" | "shortest" | "longest" | "travelers"
export const SHARED_PAGE_SIZE = 9

export async function getSharedItineraries(o: { search?: string; sort?: SharedSort; days?: number; travelers?: "1" | "2" | "3-5" | "6"; page?: number }) {
  const q = o.search?.trim()
  const where: Prisma.ItineraryWhereInput = {
    ...SHARED_WHERE,
    ...(o.days ? (o.days >= 4 ? { numberOfDays: { gte: 4 } } : { numberOfDays: o.days }) : {}),
    ...(o.travelers === "1" ? { groupSize: 1 } : o.travelers === "2" ? { groupSize: 2 } : o.travelers === "3-5" ? { groupSize: { gte: 3, lte: 5 } } : o.travelers === "6" ? { groupSize: { gte: 6 } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { stops: { some: { spot: { name: { contains: q, mode: "insensitive" } } } } }] } : {}),
  }
  const orderBy: Prisma.ItineraryOrderByWithRelationInput[] =
    o.sort === "shortest" ? [{ numberOfDays: "asc" }, { updatedAt: "desc" }]
    : o.sort === "longest" ? [{ numberOfDays: "desc" }, { updatedAt: "desc" }]
    : o.sort === "travelers" ? [{ groupSize: "desc" }, { updatedAt: "desc" }]
    : [{ updatedAt: "desc" }]
  const page = Math.max(1, o.page ?? 1)
  const [rows, total] = await Promise.all([
    prisma.itinerary.findMany({ where, orderBy, skip: (page - 1) * SHARED_PAGE_SIZE, take: SHARED_PAGE_SIZE, select: { ...SUMMARY, snapshot: true } }),
    prisma.itinerary.count({ where }),
  ])
  return {
    total, page, pages: Math.max(1, Math.ceil(total / SHARED_PAGE_SIZE)),
    items: rows.map(({ snapshot, ...r }) => {
      const snap = snapshot as unknown as VisitorSnapshot
      // Changed from a ready-made plan or from another visitor's: Modified; picked spots: Created
      return { ...r, label: snap.basedOn || snap.mode === "auto" ? "Modified Itinerary" : "Created Itinerary" }
    }),
  }
}

/** One shared itinerary for its preview (#242 §4); null when it isn't shared. */
export async function getSharedItinerary(key: string) {
  const it = await prisma.itinerary.findFirst({
    where: { ...SHARED_WHERE, shareToken: key },
    select: { shareToken: true, name: true, numberOfDays: true, groupSize: true, totalEstimatedCost: true, snapshot: true },
  })
  return it ? { ...it, snapshot: it.snapshot as unknown as VisitorSnapshot } : null
}
