import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { RegisterForm } from "@/components/features/register/register-form"
import { requireManager } from "@/lib/auth/require-manager"
import { prisma } from "@/lib/db/prisma"
import { getCategories } from "@/lib/services/categories.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { getActivities } from "@/lib/services/activities.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { getVerifiedPermits } from "@/lib/services/establishment-applications.service"
import { formatDate } from "@/lib/utils/format"
import type { ApplicationEstablishmentType } from "@prisma/client"

export const metadata: Metadata = { title: "Add Establishment" }

const TYPES: Record<string, ApplicationEstablishmentType> = { "tourist-spot": "DESTINATION", dining: "DINING", accommodation: "ACCOMMODATION" }

export default async function AddEstablishmentPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams
  const session = await requireManager()
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, phone: true },
  })
  // The manager's own establishments, offered as the source for Auto-Fill (Revision Report v3 §6.2)
  const shared = { id: true, name: true, shortDesc: true, description: true, address: true, barangay: true, lat: true, lng: true, contactPhone: true, website: true, facebookUrl: true, googleMapsUrl: true, coverImage: true } as const
  const [spots, dining, stays] = await Promise.all([
    prisma.touristSpot.findMany({ where: { managerId: user.id }, select: { ...shared, contactEmail: true, images: { select: { url: true } } }, orderBy: { name: "asc" } }),
    prisma.diningEstablishment.findMany({ where: { managerId: user.id }, select: { ...shared, images: { where: { imageType: "GENERAL" }, select: { url: true } } }, orderBy: { name: "asc" } }),
    prisma.accommodation.findMany({ where: { managerId: user.id }, select: { ...shared, contactEmail: true, images: { select: { url: true } } }, orderBy: { name: "asc" } }),
  ])
  const sources = [
    ...spots.map((e) => ({ ...e, typeLabel: "Tourist Spot" })),
    ...dining.map((e) => ({ ...e, typeLabel: "Dining" })),
    ...stays.map((e) => ({ ...e, typeLabel: "Accommodation" })),
  ].map(({ images, coverImage, ...e }) => ({
    ...e,
    photoUrls: [...new Set([coverImage, ...images.map((i) => i.url)].filter((u): u is string => !!u))],
  }))
  const [categories, amenities, activities, diningTags, permits] = await Promise.all([
    getCategories(),
    getAmenities(),
    getActivities(),
    getDiningTags(),
    getVerifiedPermits(user.email),
  ])

  return (
    <div className="max-w-6xl">
      <PageHeader title="Add Establishment" description="Register another tourist spot, dining place, or accommodation under your account. The Tourism Office reviews it before it goes live." />
      <RegisterForm
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        amenities={amenities.map((a) => ({ id: a.id, name: a.name }))}
        activities={activities.map((a) => ({ id: a.id, name: a.name }))}
        diningTags={diningTags.map((t) => ({ id: t.id, name: t.name }))}
        managerContext={{ name: user.name ?? user.email, email: user.email, phone: user.phone }}
        initialType={type ? TYPES[type] : undefined}
        existingEstablishments={sources}
        verifiedPermits={permits.map((p, i) => ({
          applicationId: p.id,
          label: `Business permit ${i + 1} — verified with ${p.name}`,
          detail: p.reviewedAt ? `Verified ${formatDate(p.reviewedAt)} by the Tourism Office` : "Verified by the Tourism Office",
        }))}
      />
    </div>
  )
}
