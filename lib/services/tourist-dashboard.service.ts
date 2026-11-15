import { prisma } from "@/lib/db/prisma"

/** Recently added or updated published spots, dining places and accommodations (#177 Dashboard). */
export async function getLatestEstablishmentUpdates(limit = 4) {
  const [spots, dining, stays] = await Promise.all([
    prisma.touristSpot.findMany({ where: { status: "PUBLISHED" }, select: { name: true, slug: true, coverImage: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: limit }),
    prisma.diningEstablishment.findMany({ where: { availability: "AVAILABLE" }, select: { name: true, slug: true, coverImage: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: limit }),
    prisma.accommodation.findMany({ where: { status: "PUBLISHED" }, select: { name: true, slug: true, coverImage: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: limit }),
  ])
  return [
    ...spots.map((s) => ({ kind: "Tourist Spot", name: s.name, slug: s.slug, image: s.coverImage, updatedAt: s.updatedAt, href: `/account/spots/${s.slug}` })),
    ...dining.map((s) => ({ kind: "Dining", name: s.name, slug: s.slug, image: s.coverImage, updatedAt: s.updatedAt, href: `/account/dining/${s.slug}` })),
    ...stays.map((s) => ({ kind: "Accommodation", name: s.name, slug: s.slug, image: s.coverImage, updatedAt: s.updatedAt, href: `/account/accommodations/${s.slug}` })),
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, limit)
}
