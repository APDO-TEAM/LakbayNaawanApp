import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import { notifySavedPlaceUpdate, SPOT_WATCH_SELECT } from "@/lib/services/tourist-notifications.service"
import type { SpotStatus, ItineraryTheme } from "@prisma/client"
import { NAAWAN_BUS_TERMINAL_SLUG } from "@/lib/services/itinerary.service"
import { FORMER_SPOT_PREFIX } from "@/lib/services/visitor-logs.service"

const SPOT_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  address: true,
  barangay: true,
  adultFee: true,
  entryFee: true,
  rating: true,
  reviewCount: true,
  visitCount: true,
  status: true,
  featured: true,
  openingTime: true,
  closingTime: true,
  category: { select: { id: true, name: true, icon: true, color: true } },
  manager: { select: { id: true, name: true, email: true } },
} as const

const SPOT_DETAIL_SELECT = {
  ...SPOT_CARD_SELECT,
  categoryId: true,
  description: true,
  lat: true,
  lng: true,
  childFee: true,
  seniorFee: true,
  themes: true,
  contactPhone: true,
  contactEmail: true,
  website: true,
  facebookUrl: true,
  googleMapsUrl: true,
  safetyNotes: true,
  travelTips: true,
  rulesAndRegulations: true,
  managerId: true,
  images: { orderBy: { order: "asc" as const } },
  amenities: { select: { id: true, name: true, icon: true } },
  activities: { select: { id: true, name: true, icon: true } },
  diningOptions: {
    select: {
      id: true, name: true, slug: true, shortDesc: true, coverImage: true,
      priceMin: true, priceMax: true, recommendedMeals: true, rating: true, reviewCount: true,
      availability: true,
    },
  },
  fareRates: { where: { isActive: true }, orderBy: { createdAt: "asc" as const } },
  createdAt: true,
  updatedAt: true,
} as const

export type SortOption = "featured" | "rating" | "visits" | "newest" | "budget"

export interface GetSpotsParams {
  search?: string
  status?: SpotStatus | "ALL"
  categoryId?: string
  activityId?: string
  featuredOnly?: boolean
  minRating?: number
  maxFee?: number
  freeOnly?: boolean
  sort?: SortOption
  page?: number
  pageSize?: number
}

function buildOrderBy(sort?: SortOption) {
  switch (sort) {
    case "rating":  return [{ rating: "desc" as const }]
    // Most visited first (recorded headcount); ties keep a stable alphabetical order
    case "visits":  return [{ visitCount: "desc" as const }, { name: "asc" as const }]
    case "newest":  return [{ createdAt: "desc" as const }]
    case "budget":  return [{ adultFee: "asc" as const }, { entryFee: "asc" as const }]
    default:        return [{ visitCount: "desc" as const }, { name: "asc" as const }]
  }
}

export async function getSpots({
  search,
  status,
  categoryId,
  activityId,
  featuredOnly,
  minRating,
  maxFee,
  freeOnly,
  sort,
  page = 1,
  pageSize = 20,
}: GetSpotsParams = {}) {
  const where = {
    AND: [
      // Excludes the seeded Naawan Bus Terminal reference location — it's a
      // real TouristSpot row (so it can be a Transport Route endpoint), not
      // an actual destination, so it shouldn't clutter this list.
      { slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { address: { contains: search, mode: "insensitive" as const } },
              { barangay: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      status && status !== "ALL" ? { status } : {},
      categoryId ? { categoryId } : {},
      activityId ? { activities: { some: { id: activityId } } } : {},
      featuredOnly ? { featured: true } : {},
      minRating ? { rating: { gte: minRating } } : {},
      freeOnly ? { OR: [{ adultFee: 0 }, { adultFee: null }, { entryFee: 0 }, { entryFee: null }] } : {},
      maxFee != null && !freeOnly
        ? { OR: [{ adultFee: { lte: maxFee } }, { adultFee: null }] }
        : {},
    ],
  }

  const [spots, total] = await Promise.all([
    prisma.touristSpot.findMany({
      where,
      select: SPOT_CARD_SELECT,
      orderBy: buildOrderBy(sort),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.touristSpot.count({ where }),
  ])

  return { spots, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getPublishedSpots(params: Omit<GetSpotsParams, "status"> = {}) {
  return getSpots({ ...params, status: "PUBLISHED" })
}

export async function getSpotOptions() {
  return prisma.touristSpot.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })
}

export async function getSpotBySlug(slug: string) {
  return prisma.touristSpot.findUnique({
    where: { slug },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function getSpotById(id: string) {
  return prisma.touristSpot.findUnique({
    where: { id },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function createSpot(data: {
  name: string
  slug: string
  description: string
  shortDesc: string
  address: string
  barangay?: string
  lat: number
  lng: number
  categoryId?: string
  adultFee?: number
  childFee?: number
  seniorFee?: number
  entryFee?: number
  openingTime?: string
  closingTime?: string
  contactPhone?: string
  contactEmail?: string
  website?: string
  facebookUrl?: string
  googleMapsUrl?: string
  safetyNotes?: string
  travelTips?: string
  amenityIds?: string[]
  diningIds?: string[]
  themes?: ItineraryTheme[]
  status?: SpotStatus
  featured?: boolean
  managerId?: string | null
}) {
  const { amenityIds = [], diningIds = [], managerId, ...rest } = data
  return prisma.touristSpot.create({
    data: {
      ...rest,
      managerId: managerId ?? undefined,
      amenities: { connect: amenityIds.map((id) => ({ id })) },
      diningOptions: { connect: diningIds.map((id) => ({ id })) },
    },
    select: SPOT_DETAIL_SELECT,
  })
}

export async function updateSpot(
  id: string,
  data: {
    name?: string
    slug?: string
    description?: string
    shortDesc?: string
    address?: string
    barangay?: string
    lat?: number
    lng?: number
    categoryId?: string | null
    adultFee?: number | null
    childFee?: number | null
    seniorFee?: number | null
    entryFee?: number | null
    openingTime?: string | null
    closingTime?: string | null
    contactPhone?: string | null
    contactEmail?: string | null
    website?: string | null
    facebookUrl?: string | null
    googleMapsUrl?: string | null
    safetyNotes?: string | null
    travelTips?: string | null
    rulesAndRegulations?: string | null
    amenityIds?: string[]
    diningIds?: string[]
    themes?: ItineraryTheme[]
    status?: SpotStatus
    featured?: boolean
    managerId?: string | null
    coverImage?: string | null
  }
) {
  const { amenityIds, diningIds, ...rest } = data
  const before = await prisma.touristSpot.findUnique({ where: { id }, select: SPOT_WATCH_SELECT })
  const updated = await prisma.touristSpot.update({
    where: { id },
    data: {
      ...rest,
      ...(amenityIds !== undefined && {
        amenities: { set: amenityIds.map((aid) => ({ id: aid })) },
      }),
      ...(diningIds !== undefined && {
        diningOptions: { set: diningIds.map((did) => ({ id: did })) },
      }),
    },
    select: SPOT_DETAIL_SELECT,
  })
  // Tourists who saved this spot hear about new hours, fees or amenities (#177); never blocks the save
  if (before) {
    const after = await prisma.touristSpot.findUnique({ where: { id }, select: SPOT_WATCH_SELECT })
    if (after) await notifySavedPlaceUpdate({ id, name: updated.name, slug: updated.slug }, before, after).catch((err) => console.warn("[saved-place] notify failed:", err))
  }
  return updated
}

export async function archiveSpot(id: string) {
  return prisma.touristSpot.update({
    where: { id },
    data: { status: "ARCHIVED" },
    select: { id: true, name: true, status: true },
  })
}

export async function restoreSpot(id: string) {
  return prisma.touristSpot.update({
    where: { id },
    data: { status: "DRAFT" },
    select: { id: true, name: true, status: true },
  })
}

/**
 * What a permanent delete of a tourist spot touches (#189, #220), shown to the Admin before confirming.
 * Removed with the spot: its photos, QR codes, Things to Do, fees, Travel Guide, fare routes, saved
 * places, its stops in saved itineraries and circuits, and the reviews about it.
 * Kept: visitor records (unlinked, with the spot's name as a historical reference, so reports and
 * totals don't change), and dining places, accommodations and activities linked to it (unlinked).
 */
export async function getSpotDeletionImpact(id: string) {
  const spot = await prisma.touristSpot.findUnique({ where: { id }, select: { id: true, name: true, managerId: true, manager: { select: { name: true, email: true } } } })
  if (!spot) return null
  const [visitorLogs, headcount, feedbacks, itineraryStops, plans, circuitStops, qrCodes, images, thingsToDo, travelGuide, fareRoutes, savedPlaces, dinings, accommodations, activities] = await Promise.all([
    prisma.visitorLog.count({ where: { spotId: id } }),
    prisma.visitorLog.aggregate({ where: { spotId: id }, _sum: { groupSize: true } }),
    prisma.feedback.count({ where: { spotId: id } }),
    prisma.itineraryStop.count({ where: { spotId: id } }),
    prisma.itinerary.count({ where: { stops: { some: { spotId: id } } } }),
    prisma.tourismCircuitStop.count({ where: { spotId: id } }),
    prisma.qRCode.count({ where: { spotId: id } }),
    prisma.touristSpotImage.count({ where: { spotId: id } }),
    prisma.activityOffering.count({ where: { spotId: id } }),
    prisma.spotTravelGuide.count({ where: { spotId: id } }),
    prisma.transportRoute.count({ where: { OR: [{ fromSpotId: id }, { toSpotId: id }] } }),
    prisma.savedPlace.count({ where: { spotId: id } }),
    prisma.diningEstablishment.count({ where: { placeSpotId: id } }),
    prisma.accommodation.count({ where: { spotId: id } }),
    prisma.activity.count({ where: { associatedSpotId: id } }),
  ])
  let managerRemoved = false
  if (spot.managerId) {
    const [s, d, a] = await Promise.all([
      prisma.touristSpot.count({ where: { managerId: spot.managerId, id: { not: id } } }),
      prisma.diningEstablishment.count({ where: { managerId: spot.managerId } }),
      prisma.accommodation.count({ where: { managerId: spot.managerId } }),
    ])
    managerRemoved = s + d + a === 0
  }
  return {
    id: spot.id, name: spot.name,
    manager: spot.manager ? { name: spot.manager.name, email: spot.manager.email, removed: managerRemoved } : null,
    removed: { feedbacks, itineraryStops, plans, circuitStops, qrCodes, images, thingsToDo, travelGuide, fareRoutes, savedPlaces },
    kept: { visitorLogs, visitors: headcount._sum.groupSize ?? 0, dinings, accommodations, activities },
  }
}
export type SpotDeletionImpact = NonNullable<Awaited<ReturnType<typeof getSpotDeletionImpact>>>

/** A saved plan's planner snapshot without the deleted spot (#189). */
export function snapshotWithoutSpot(snapshot: unknown, spotId: string, spotName: string): unknown {
  if (!snapshot || typeof snapshot !== "object") return snapshot
  const snap = snapshot as { picks?: { spotId: string }[]; itinerary?: { days?: { timeline?: { type: string; stop?: { spot?: { id?: string }; order?: number } }[] }[]; generationNotes?: string[] } }
  const days = snap.itinerary?.days?.map((d) => {
    let order = 0
    const timeline = (d.timeline ?? []).filter((e) => !(e.type === "STOP" && e.stop?.spot?.id === spotId))
      .map((e) => (e.type === "STOP" && e.stop ? { ...e, stop: { ...e.stop, order: ++order } } : e))
    return { ...d, timeline }
  })
  return {
    ...snap,
    picks: snap.picks?.filter((p) => p.spotId !== spotId),
    ...(snap.itinerary ? {
      itinerary: {
        ...snap.itinerary, days,
        generationNotes: [`${spotName} was removed from Naawan's destinations, so it's no longer in this plan.`, ...(snap.itinerary.generationNotes ?? [])],
      },
    } : {}),
  }
}

/** Permanently deletes a tourist spot after the Admin typed its name (#220). All-or-nothing. */
export async function deleteSpot(id: string, confirmName: string) {
  const impact = await getSpotDeletionImpact(id)
  if (!impact) throw new Error("This tourist spot no longer exists.")
  if (confirmName.trim().toLowerCase() !== impact.name.trim().toLowerCase()) {
    throw new Error(`Type the tourist spot's name exactly ("${impact.name}") to confirm.`)
  }

  // Saved itineraries that include this spot lose it; their remaining stops are renumbered
  const name = impact.name
  const plans = await prisma.itinerary.findMany({ where: { stops: { some: { spotId: id } } }, select: { id: true, snapshot: true } })
  const remaining = plans.length
    ? await prisma.itineraryStop.findMany({
        where: { itineraryId: { in: plans.map((p) => p.id) }, spotId: { not: id } },
        select: { id: true, itineraryId: true, dayNumber: true, order: true },
        orderBy: [{ itineraryId: "asc" }, { dayNumber: "asc" }, { order: "asc" }],
      })
    : []
  const renumber: { id: string; order: number }[] = []
  const counter = new Map<string, number>()
  for (const r of remaining) {
    const key = `${r.itineraryId}|${r.dayNumber}`
    const n = (counter.get(key) ?? 0) + 1
    counter.set(key, n)
    if (n !== r.order) renumber.push({ id: r.id, order: n })
  }

  const spot = await prisma.touristSpot.findUnique({ where: { id }, select: { managerId: true } })

  const deleted = (await prisma.$transaction([
    // Visitor records stay (reports and totals don't change): unlinked, with the spot's name kept
    prisma.$executeRaw`update "VisitorLog" set "spotId" = null,
      notes = ${FORMER_SPOT_PREFIX + name} || coalesce(' · ' || nullif(notes, ''), '') where "spotId" = ${id}`,
    // Reviews are about this place only, so they go with it
    prisma.feedback.deleteMany({ where: { spotId: id } }),
    prisma.itineraryStop.deleteMany({ where: { spotId: id } }),
    ...renumber.map((r) => prisma.itineraryStop.update({ where: { id: r.id }, data: { order: r.order } })),
    ...plans.filter((p) => p.snapshot).map((p) => prisma.itinerary.update({
      where: { id: p.id },
      data: { snapshot: snapshotWithoutSpot(p.snapshot, id, name) as Prisma.InputJsonValue },
    })),
    prisma.tourismCircuitStop.deleteMany({ where: { spotId: id } }),
    prisma.touristSpot.delete({ where: { id } }),
  ])).at(-1) as Awaited<ReturnType<typeof prisma.touristSpot.delete>>

  // A manager account with no other establishment left to manage is
  // orphaned — clean it up too so it doesn't linger on the Users page. A
  // manager can now be linked to spots, dining establishments, and
  // accommodations at once, so this must check all three before deleting
  // the account, not just remaining TouristSpots.
  if (spot?.managerId) {
    const [remainingSpots, remainingDining, remainingAccommodations] = await Promise.all([
      prisma.touristSpot.count({ where: { managerId: spot.managerId } }),
      prisma.diningEstablishment.count({ where: { managerId: spot.managerId } }),
      prisma.accommodation.count({ where: { managerId: spot.managerId } }),
    ])
    if (remainingSpots === 0 && remainingDining === 0 && remainingAccommodations === 0) {
      await prisma.user.delete({ where: { id: spot.managerId } }).catch(() => {
        // Best-effort — if this somehow fails, the spot deletion above still succeeded.
      })
    }
  }

  return { ...deleted, impact }
}


export async function assignManager(spotId: string, managerId: string | null) {
  return prisma.touristSpot.update({
    where: { id: spotId },
    data: { managerId },
    select: { id: true, name: true, managerId: true },
  })
}

// Images
export async function addSpotImage(data: {
  spotId: string
  url: string
  alt?: string
  order?: number
  isCover?: boolean
}) {
  return prisma.touristSpotImage.create({ data })
}

export async function deleteSpotImage(spotId: string, imageId: string) {
  const result = await prisma.touristSpotImage.deleteMany({
    where: { id: imageId, spotId },
  })
  if (result.count === 0) {
    throw new Error("Image not found for this spot.")
  }
}

export async function setCoverImage(spotId: string, imageId: string) {
  const image = await prisma.touristSpotImage.findFirst({
    where: { id: imageId, spotId },
  })
  if (!image) {
    throw new Error("Image not found for this spot.")
  }
  await prisma.touristSpotImage.updateMany({
    where: { spotId },
    data: { isCover: false },
  })
  await prisma.touristSpotImage.update({
    where: { id: imageId },
    data: { isCover: true },
  })
  await prisma.touristSpot.update({
    where: { id: spotId },
    data: { coverImage: image.url },
  })
}

export async function getSpotImages(spotId: string) {
  return prisma.touristSpotImage.findMany({
    where: { spotId },
    orderBy: { order: "asc" },
  })
}

// Managers
export async function getAvailableManagers() {
  return prisma.user.findMany({
    where: { role: "MANAGER", status: "ACTIVE" },
    select: { id: true, name: true, email: true, managedSpots: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  })
}
