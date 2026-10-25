import { prisma } from "@/lib/db/prisma"

export type ReviewKind = "SPOT" | "ACCOMMODATION" | "DINING"

/** One reviewable service at a physical place, with what its review form submits against. */
export interface ReviewService {
  kind: ReviewKind
  name: string
  /** Spot id, or the accommodation's / dining's review token. */
  target: string
  /** The service's public page. */
  href: string
}

export interface ReviewPlace {
  name: string
  location: string
  coverImage: string | null
  services: ReviewService[]
  /** The URL printed on this place's Review QR — the same one whatever services are added later. */
  qrPath: string
}

const SPOT = { id: true, name: true, slug: true, barangay: true, coverImage: true, status: true } as const
const STAY = { id: true, name: true, slug: true, barangay: true, coverImage: true, status: true, spotId: true, reviewToken: true } as const
const DINING = { id: true, name: true, slug: true, barangay: true, coverImage: true, reviewToken: true, placeSpotId: true, placeAccommodationId: true } as const

const where = (barangay: string | null) => `${barangay ? `${barangay}, ` : ""}Naawan, Misamis Oriental`

/**
 * One Review QR per physical establishment (Revision Report v3 §9.1). Any member's
 * review link — /review/<spot slug>, /accommodations/review/<token>,
 * /dining/review/<token> — resolves to the whole place: the tourist spot, the
 * accommodation linked to it, and the dining places marked as being there.
 * Only approved (published) services are offered.
 */
export async function resolveReviewPlace(from: { spotSlug?: string; accommodationToken?: string; diningToken?: string }): Promise<ReviewPlace | null> {
  let spotId: string | null = null
  let stayId: string | null = null

  if (from.spotSlug) {
    const spot = await prisma.touristSpot.findUnique({ where: { slug: from.spotSlug }, select: { id: true } })
    spotId = spot?.id ?? null
  } else if (from.accommodationToken) {
    const stay = await prisma.accommodation.findUnique({ where: { reviewToken: from.accommodationToken }, select: { id: true, spotId: true } })
    if (stay) { stayId = stay.id; spotId = stay.spotId }
  } else if (from.diningToken) {
    const d = await prisma.diningEstablishment.findUnique({ where: { reviewToken: from.diningToken }, select: DINING })
    if (!d) return null
    if (d.placeSpotId) spotId = d.placeSpotId
    else if (d.placeAccommodationId) {
      const stay = await prisma.accommodation.findUnique({ where: { id: d.placeAccommodationId }, select: { id: true, spotId: true } })
      stayId = stay?.id ?? null
      spotId = stay?.spotId ?? null
    } else {
      return {
        name: d.name, location: where(d.barangay), coverImage: d.coverImage,
        services: [{ kind: "DINING", name: d.name, target: d.reviewToken, href: `/dining/${d.slug}` }],
        qrPath: `/dining/review/${d.reviewToken}`,
      }
    }
  } else return null

  const spot = spotId ? await prisma.touristSpot.findUnique({ where: { id: spotId }, select: SPOT }) : null
  const stays = spot
    ? await prisma.accommodation.findMany({ where: { spotId: spot.id }, select: STAY, orderBy: { createdAt: "asc" } })
    : stayId ? await prisma.accommodation.findMany({ where: { id: stayId }, select: STAY }) : []
  const stay = stays.find((a) => a.status === "PUBLISHED") ?? null
  const dining = await prisma.diningEstablishment.findMany({
    where: { OR: [...(spot ? [{ placeSpotId: spot.id }] : []), ...(stays.length ? [{ placeAccommodationId: { in: stays.map((a) => a.id) } }] : [])] },
    select: DINING,
    orderBy: { name: "asc" },
  })

  const services: ReviewService[] = [
    ...(spot?.status === "PUBLISHED" ? [{ kind: "SPOT" as const, name: spot.name, target: spot.id, href: `/destinations/${spot.slug}` }] : []),
    ...(stay ? [{ kind: "ACCOMMODATION" as const, name: stay.name, target: stay.reviewToken, href: `/accommodations/${stay.slug}` }] : []),
    ...dining.map((d) => ({ kind: "DINING" as const, name: d.name, target: d.reviewToken, href: `/dining/${d.slug}` })),
  ]
  if (services.length === 0) return null
  const main = spot ?? stays[0]
  return {
    name: main.name,
    location: where(main.barangay),
    coverImage: main.coverImage ?? stay?.coverImage ?? null,
    services,
    qrPath: spot ? `/review/${spot.slug}` : `/accommodations/review/${stays[0].reviewToken}`,
  }
}

/** Tourist spots and accommodations a dining place can be "at" (admin dining form). */
export async function getPhysicalPlaceOptions() {
  const [spots, stays] = await Promise.all([
    prisma.touristSpot.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.accommodation.findMany({ where: { spotId: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])
  return [
    ...spots.map((s) => ({ value: `spot:${s.id}`, label: `${s.name} (Tourist Spot)` })),
    ...stays.map((a) => ({ value: `stay:${a.id}`, label: `${a.name} (Accommodation)` })),
  ]
}

export type ReviewMember = { spotId: string } | { accommodationId: string } | { diningId: string }

/** The place behind one of its members, plus that member's manager (for QR access checks). */
export async function resolveReviewPlaceForMember(member: ReviewMember): Promise<{ place: ReviewPlace | null; managerId: string | null }> {
  if ("spotId" in member) {
    const s = await prisma.touristSpot.findUnique({ where: { id: member.spotId }, select: { slug: true, managerId: true } })
    return { place: s ? await resolveReviewPlace({ spotSlug: s.slug }) : null, managerId: s?.managerId ?? null }
  }
  if ("accommodationId" in member) {
    const a = await prisma.accommodation.findUnique({ where: { id: member.accommodationId }, select: { reviewToken: true, managerId: true } })
    return { place: a ? await resolveReviewPlace({ accommodationToken: a.reviewToken }) : null, managerId: a?.managerId ?? null }
  }
  const d = await prisma.diningEstablishment.findUnique({ where: { id: member.diningId }, select: { reviewToken: true, managerId: true } })
  return { place: d ? await resolveReviewPlace({ diningToken: d.reviewToken }) : null, managerId: d?.managerId ?? null }
}

export const REVIEW_KIND_LABELS: Record<ReviewKind, string> = { SPOT: "Tourist Spot", ACCOMMODATION: "Accommodation", DINING: "Dining" }
