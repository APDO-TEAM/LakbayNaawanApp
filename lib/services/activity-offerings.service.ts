import { prisma } from "@/lib/db/prisma"

const OFFERING_SELECT = {
  id: true,
  activityId: true,
  spotId: true,
  photoUrl: true,
  photoUrls: true,
  description: true,
  whatToExpect: true,
  suitableFor: true,
  bestTimeToVisit: true,
  whatToBring: true,
  accessInfo: true,
  safetyReminders: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  activity: { select: { id: true, name: true, slug: true, icon: true, coverImage: true, isActive: true } },
  spot: { select: { id: true, name: true, slug: true, coverImage: true, address: true, barangay: true, shortDesc: true, status: true } },
} as const

/**
 * Keeps the plain TouristSpot.activities relation equal to the spot's ACTIVE
 * offerings of active activities — the itinerary generator, search and
 * category filters read that relation.
 */
export async function syncSpotActivities(spotId: string) {
  const active = await prisma.activityOffering.findMany({
    where: { spotId, isActive: true, activity: { isActive: true } },
    select: { activityId: true },
  })
  await prisma.touristSpot.update({
    where: { id: spotId },
    data: { activities: { set: active.map((o) => ({ id: o.activityId })) } },
  })
}

export async function getOfferingsForActivity(activityId: string) {
  return prisma.activityOffering.findMany({ where: { activityId }, select: OFFERING_SELECT, orderBy: { createdAt: "asc" } })
}

export async function getOfferingsForSpot(spotId: string, { activeOnly = false } = {}) {
  return prisma.activityOffering.findMany({
    where: { spotId, ...(activeOnly && { isActive: true, activity: { isActive: true } }) },
    select: OFFERING_SELECT,
    orderBy: { activity: { name: "asc" } },
  })
}

export async function getOfferingById(id: string) {
  return prisma.activityOffering.findUnique({ where: { id }, select: OFFERING_SELECT })
}

export interface OfferingDetails {
  photoUrls?: string[]
  description?: string | null
  whatToExpect?: string | null
  suitableFor?: string | null
  bestTimeToVisit?: string | null
  whatToBring?: string | null
  accessInfo?: string | null
  safetyReminders?: string | null
  isActive?: boolean
}

// Keep the deprecated single photoUrl equal to the first photo.
const withLegacyPhoto = <T extends OfferingDetails>(d: T) =>
  d.photoUrls === undefined ? d : { ...d, photoUrl: d.photoUrls[0] ?? null }

export async function upsertOffering(data: OfferingDetails & {
  activityId: string
  spotId: string
  createdById?: string | null
}) {
  const { activityId, spotId, createdById, ...rest } = data
  const fields = withLegacyPhoto(rest)
  const offering = await prisma.activityOffering.upsert({
    where: { activityId_spotId: { activityId, spotId } },
    create: { activityId, spotId, createdById, ...fields },
    update: fields,
    select: OFFERING_SELECT,
  })
  await syncSpotActivities(spotId)
  return offering
}

export async function updateOffering(id: string, data: OfferingDetails) {
  const offering = await prisma.activityOffering.update({ where: { id }, data: withLegacyPhoto(data), select: OFFERING_SELECT })
  await syncSpotActivities(offering.spotId)
  return offering
}

export async function deleteOffering(id: string) {
  const offering = await prisma.activityOffering.delete({ where: { id }, select: { spotId: true, photoUrl: true, photoUrls: true } })
  await syncSpotActivities(offering.spotId)
  return offering
}

/** After an activity is activated/deactivated, re-sync every spot offering it. */
export async function syncActivitySpots(activityId: string) {
  const spots = await prisma.activityOffering.findMany({ where: { activityId }, select: { spotId: true } })
  for (const { spotId } of spots) await syncSpotActivities(spotId)
}

// ─── Public (Revision Report §17.5–17.7) ─────────────────────────────────────

const PUBLIC_OFFERING_WHERE = { isActive: true, spot: { status: "PUBLISHED" as const } }

/** Active activities that at least one published destination currently offers. */
export async function getPublicActivitiesWithSpots() {
  const activities = await prisma.activity.findMany({
    where: { isActive: true, offerings: { some: PUBLIC_OFFERING_WHERE } },
    select: {
      id: true, name: true, slug: true, icon: true, description: true, coverImage: true,
      offerings: {
        where: PUBLIC_OFFERING_WHERE,
        select: { photoUrl: true, spot: { select: { name: true, coverImage: true } } },
        orderBy: { spot: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  })
  return activities.map(({ offerings, ...a }) => ({
    ...a,
    spotCount: offerings.length,
    spotNames: offerings.map((o) => o.spot.name),
    // No admin cover yet → borrow a destination's own photo rather than an empty placeholder (v2 §5.1)
    cardImage: a.coverImage ?? offerings.map((o) => o.photoUrl ?? o.spot.coverImage).find(Boolean) ?? null,
  }))
}

/** Every published destination offering this activity, with that place's own photo/description. */
export async function getPublicOfferingsForActivity(activityId: string) {
  return prisma.activityOffering.findMany({
    where: { activityId, ...PUBLIC_OFFERING_WHERE },
    select: OFFERING_SELECT,
    orderBy: { spot: { name: "asc" } },
  })
}

/** One activity at one published destination — the "Swimming at BEAT Naawan Resort" page (Revision Report v2 §5.3). */
export async function getPublicOfferingDetail(activitySlug: string, spotSlug: string) {
  return prisma.activityOffering.findFirst({
    where: { activity: { slug: activitySlug, isActive: true }, spot: { slug: spotSlug, status: "PUBLISHED" }, isActive: true },
    select: {
      id: true, photoUrl: true, photoUrls: true, description: true, whatToExpect: true, suitableFor: true,
      bestTimeToVisit: true, whatToBring: true, accessInfo: true, safetyReminders: true,
      activity: { select: { id: true, name: true, slug: true, icon: true, description: true, coverImage: true } },
      spot: {
        select: {
          id: true, name: true, slug: true, address: true, barangay: true, lat: true, lng: true, shortDesc: true,
          coverImage: true, contactPhone: true, facebookUrl: true, googleMapsUrl: true,
        },
      },
    },
  })
}
