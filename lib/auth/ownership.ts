import { prisma } from "@/lib/db/prisma"
import { requireManager } from "@/lib/auth/require-manager"
import type { UserRole } from "@/types/user"

export type ManagedEstablishmentType = "SPOT" | "DINING" | "ACCOMMODATION"

export interface ManagedEstablishmentSummary {
  id: string
  type: ManagedEstablishmentType
  name: string
  slug: string
  status: string
  coverImage: string | null
}

// A manager can now own more than one establishment (across any of the
// three types) since the establishment-application approval flow links an
// existing manager account to new establishments instead of always
// creating a new account. This is the single place that lists them all,
// used to drive the "My Establishments" picker and the manager nav.
export async function getManagerEstablishments(): Promise<ManagedEstablishmentSummary[]> {
  const session = await requireManager()
  const role = session.user.role as UserRole
  if (role === "ADMIN") return []

  const [spots, dining, accommodations] = await Promise.all([
    prisma.touristSpot.findMany({
      where: { managerId: session.user.id },
      select: { id: true, name: true, slug: true, status: true, coverImage: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.diningEstablishment.findMany({
      where: { managerId: session.user.id },
      select: { id: true, name: true, slug: true, availability: true, coverImage: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.accommodation.findMany({
      where: { managerId: session.user.id },
      select: { id: true, name: true, slug: true, status: true, coverImage: true },
      orderBy: { createdAt: "asc" },
    }),
  ])

  return [
    ...spots.map((s) => ({ id: s.id, type: "SPOT" as const, name: s.name, slug: s.slug, status: s.status, coverImage: s.coverImage })),
    ...dining.map((d) => ({ id: d.id, type: "DINING" as const, name: d.name, slug: d.slug, status: d.availability, coverImage: d.coverImage })),
    ...accommodations.map((a) => ({ id: a.id, type: "ACCOMMODATION" as const, name: a.name, slug: a.slug, status: a.status, coverImage: a.coverImage })),
  ]
}

const SPOT_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  status: true,
  address: true,
  barangay: true,
  category: { select: { id: true, name: true, color: true, icon: true } },
  visitCount: true,
  rating: true,
  reviewCount: true,
} as const

// `spotId` disambiguates which of the manager's spots to load when they
// manage more than one. Omitting it falls back to their first spot (by
// creation order), preserving today's behavior for the common
// single-spot case.
export async function getManagerSpot(spotId?: string) {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return null

  return prisma.touristSpot.findFirst({
    where: spotId ? { id: spotId, managerId: session.user.id } : { managerId: session.user.id },
    select: SPOT_SELECT,
    orderBy: { createdAt: "asc" },
  })
}

export async function verifySpotOwnership(spotId: string): Promise<boolean> {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return true

  const spot = await prisma.touristSpot.findFirst({
    where: { id: spotId, managerId: session.user.id },
    select: { id: true },
  })

  return spot !== null
}

const DINING_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  availability: true,
  address: true,
  barangay: true,
  rating: true,
  reviewCount: true,
} as const

export async function getManagerDining(diningId?: string) {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return null

  return prisma.diningEstablishment.findFirst({
    where: diningId ? { id: diningId, managerId: session.user.id } : { managerId: session.user.id },
    select: DINING_SELECT,
    orderBy: { createdAt: "asc" },
  })
}

export async function verifyDiningOwnership(diningId: string): Promise<boolean> {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return true

  const dining = await prisma.diningEstablishment.findFirst({
    where: { id: diningId, managerId: session.user.id },
    select: { id: true },
  })

  return dining !== null
}

const ACCOMMODATION_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDesc: true,
  coverImage: true,
  status: true,
  address: true,
  barangay: true,
  rating: true,
  reviewCount: true,
} as const

export async function getManagerAccommodation(accommodationId?: string) {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return null

  return prisma.accommodation.findFirst({
    where: accommodationId ? { id: accommodationId, managerId: session.user.id } : { managerId: session.user.id },
    select: ACCOMMODATION_SELECT,
    orderBy: { createdAt: "asc" },
  })
}

export async function verifyAccommodationOwnership(accommodationId: string): Promise<boolean> {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") return true

  const accommodation = await prisma.accommodation.findFirst({
    where: { id: accommodationId, managerId: session.user.id },
    select: { id: true },
  })

  return accommodation !== null
}
