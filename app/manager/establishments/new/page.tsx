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
import { getReusablePermit } from "@/lib/services/establishment-applications.service"

export const metadata: Metadata = { title: "Add Establishment" }

export default async function AddEstablishmentPage() {
  const session = await requireManager()
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { name: true, email: true, phone: true },
  })
  const [categories, amenities, activities, diningTags, permit] = await Promise.all([
    getCategories(),
    getAmenities(),
    getActivities(),
    getDiningTags(),
    getReusablePermit(user.email),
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
        existingPermit={permit ? { fromName: permit.name } : null}
      />
    </div>
  )
}
