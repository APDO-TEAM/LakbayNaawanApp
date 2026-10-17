import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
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
    select: { name: true, email: true, phone: true },
  })
  const [categories, amenities, activities, diningTags, permits] = await Promise.all([
    getCategories(),
    getAmenities(),
    getActivities(),
    getDiningTags(),
    getVerifiedPermits(user.email),
  ])

  return (
    <div className="max-w-3xl">
      <PageHeader title="Add Establishment" description="Register another tourist spot, dining place, or accommodation under your account. The Tourism Office reviews it before it goes live.">
        <Button variant="outline" size="sm" className="rounded-xl" asChild>
          <Link href="/manager/establishments"><ChevronLeft className="mr-1 h-4 w-4" />My Establishments</Link>
        </Button>
      </PageHeader>
      <RegisterForm
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        amenities={amenities.map((a) => ({ id: a.id, name: a.name }))}
        activities={activities.map((a) => ({ id: a.id, name: a.name }))}
        diningTags={diningTags.map((t) => ({ id: t.id, name: t.name }))}
        managerContext={{ name: user.name ?? user.email, email: user.email, phone: user.phone }}
        initialType={type ? TYPES[type] : undefined}
        verifiedPermits={permits.map((p, i) => ({
          applicationId: p.id,
          label: `Business permit ${i + 1} — verified with ${p.name}`,
          detail: p.reviewedAt ? `Verified ${formatDate(p.reviewedAt)} by the Tourism Office` : "Verified by the Tourism Office",
        }))}
      />
    </div>
  )
}
