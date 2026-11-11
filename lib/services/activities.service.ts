import { prisma } from "@/lib/db/prisma"

export async function getActivities(includeInactive = false) {
  return prisma.activity.findMany({
    where: includeInactive ? undefined : { isActive: true },
    include: { _count: { select: { spots: true } } },
    orderBy: { name: "asc" },
  })
}

export async function createActivity(data: {
  name: string
  slug: string
  icon?: string
}) {
  return prisma.activity.create({ data })
}

export async function updateActivity(
  id: string,
  data: { name?: string; slug?: string; icon?: string; isActive?: boolean }
) {
  return prisma.activity.update({ where: { id }, data })
}

// ─── Standalone browsable Activity listing ───────────────────────────────────

const ACTIVITY_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  icon: true,
  description: true,
  coverImage: true,
  price: true,
  scheduleInfo: true,
  isActive: true,
  associatedSpot: { select: { id: true, name: true, slug: true } },
  _count: { select: { offerings: true } },
} as const

const ACTIVITY_DETAIL_SELECT = {
  ...ACTIVITY_CARD_SELECT,
  images: { orderBy: { order: "asc" as const } },
  createdAt: true,
} as const

export interface GetActivityListingsParams {
  search?: string
  activeOnly?: boolean
  page?: number
  pageSize?: number
}

export async function getActivityListings({
  search,
  activeOnly,
  page = 1,
  pageSize = 20,
}: GetActivityListingsParams = {}) {
  const where = {
    AND: [
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { description: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
      activeOnly ? { isActive: true } : {},
    ],
  }

  const [activities, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      select: ACTIVITY_CARD_SELECT,
      orderBy: { name: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.activity.count({ where }),
  ])

  return { activities, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getPublicActivityListings(params: Omit<GetActivityListingsParams, "activeOnly"> = {}) {
  return getActivityListings({ ...params, activeOnly: true })
}

export async function getActivityBySlug(slug: string) {
  return prisma.activity.findUnique({ where: { slug }, select: ACTIVITY_DETAIL_SELECT })
}

export async function getActivityById(id: string) {
  return prisma.activity.findUnique({ where: { id }, select: ACTIVITY_DETAIL_SELECT })
}

export async function createActivityListing(data: {
  name: string
  icon?: string | null
  description?: string | null
  coverImage?: string | null
  isActive?: boolean
}) {
  const base = data.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "activity"
  let slug = base
  for (let n = 2; await prisma.activity.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`
  return prisma.activity.create({ data: { ...data, slug }, select: ACTIVITY_DETAIL_SELECT })
}

export async function updateActivityListing(
  id: string,
  data: Partial<Parameters<typeof createActivityListing>[0]>
) {
  return prisma.activity.update({ where: { id }, data, select: ACTIVITY_DETAIL_SELECT })
}

export async function deleteActivityListing(id: string) {
  return prisma.activity.delete({ where: { id } })
}

export async function addActivityImage(data: {
  activityId: string
  url: string
  alt?: string
}) {
  return prisma.activityImage.create({ data })
}

export async function deleteActivityImage(imageId: string) {
  return prisma.activityImage.delete({ where: { id: imageId } })
}

export async function setActivityCoverImage(activityId: string, imageUrl: string) {
  return prisma.activity.update({ where: { id: activityId }, data: { coverImage: imageUrl } })
}

// ─── Activity Advertisements ──────────────────────────────────────────────────

export async function getActivityAdvertisements(activityId?: string) {
  return prisma.activityAdvertisement.findMany({
    where: activityId ? { activityId } : undefined,
    include: { activity: { select: { id: true, name: true, slug: true } } },
    orderBy: { startAt: "desc" },
  })
}

// Only ads that are both marked active AND within their scheduled display
// window are eligible for public display — the two checks are independent:
// an admin can deactivate early, or a still-active ad can simply be outside
// its dates.
export async function getActiveAdvertisements() {
  const now = new Date()
  return prisma.activityAdvertisement.findMany({
    where: {
      isActive: true,
      startAt: { lte: now },
      endAt: { gte: now },
    },
    include: { activity: { select: { id: true, name: true, slug: true } } },
    orderBy: { startAt: "desc" },
  })
}

// ─── Public Events (#158) ─────────────────────────────────────────────────────

const PUBLIC_EVENT_SELECT = {
  id: true, title: true, description: true, imageUrl: true, startAt: true, endAt: true,
  // The category is only a label on the event
  activity: { select: { name: true } },
} as const

/** Current and upcoming events, soonest first. */
export async function getPublicEvents() {
  return prisma.activityAdvertisement.findMany({
    where: { isActive: true, endAt: { gte: new Date() } },
    select: PUBLIC_EVENT_SELECT,
    orderBy: { startAt: "asc" },
  })
}

/** One event's own details; past active events stay viewable (shown as ended). */
export async function getPublicEvent(id: string) {
  return prisma.activityAdvertisement.findFirst({ where: { id, isActive: true }, select: PUBLIC_EVENT_SELECT })
}

export async function createActivityAdvertisement(data: {
  activityId: string
  imageUrl: string
  title: string
  description?: string | null
  startAt: Date
  endAt: Date
  isActive?: boolean
}) {
  return prisma.activityAdvertisement.create({ data })
}

export async function updateActivityAdvertisement(
  id: string,
  data: {
    imageUrl?: string
    title?: string
    description?: string | null
    startAt?: Date
    endAt?: Date
    isActive?: boolean
  }
) {
  return prisma.activityAdvertisement.update({ where: { id }, data })
}

export async function deleteActivityAdvertisement(id: string) {
  return prisma.activityAdvertisement.delete({ where: { id } })
}
