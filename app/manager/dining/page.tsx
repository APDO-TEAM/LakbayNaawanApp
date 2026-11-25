import type { Metadata } from "next"
import Link from "next/link"
import { UtensilsCrossed, Star, ExternalLink, MessageSquare } from "lucide-react"
import { getManagerDining } from "@/lib/auth/ownership"
import { getDiningById, getDiningReviewToken } from "@/lib/services/dining.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { ManagerDiningForm } from "@/components/features/manager/dining/manager-dining-form"
import { ManagerDiningImageManager } from "@/components/features/manager/dining/manager-dining-image-manager"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"

type DiningTagItem = NonNullable<Awaited<ReturnType<typeof getDiningById>>>["tags"][number]

export const metadata: Metadata = {
  title: "My Dining Establishment",
  description: "View and manage your dining establishment.",
}

const AVAILABILITY_COLORS: Record<string, string> = {
  AVAILABLE: "bg-emerald-100 text-emerald-700 border-emerald-200",
  NOT_AVAILABLE: "bg-stone-100 text-stone-600 border-stone-200",
}

interface ManagerDiningPageProps {
  searchParams: Promise<{ diningId?: string }>
}

export default async function ManagerDiningPage({ searchParams }: ManagerDiningPageProps) {
  const { diningId } = await searchParams
  const diningSummary = await getManagerDining(diningId)

  if (!diningSummary) {
    return (
      <div>
        <PageHeader title="My Dining Establishment" />
        <EmptyState
          icon={UtensilsCrossed}
          title="No dining establishment assigned"
          description="You have not been assigned to manage a dining establishment. Contact the system administrator to get assigned."
          className="mt-8"
        />
      </div>
    )
  }

  const [dining, tags, reviewToken] = await Promise.all([
    getDiningById(diningSummary.id),
    getDiningTags(true),
    getDiningReviewToken(diningSummary.id),
  ])
  if (!dining) return null

  const defaultValues = {
    shortDesc: dining.shortDesc,
    description: dining.description,
    recommendedMeals: dining.recommendedMeals,
    priceMin: dining.priceMin ?? undefined,
    priceMax: dining.priceMax ?? undefined,
    contactPhone: dining.contactPhone ?? undefined,
    website: dining.website ?? undefined,
    facebookUrl: dining.facebookUrl ?? undefined,
    googleMapsUrl: dining.googleMapsUrl ?? undefined,
    specialties: dining.specialties ?? undefined,
    notes: dining.notes ?? undefined,
    openingTime: dining.openingTime ?? undefined,
    closingTime: dining.closingTime ?? undefined,
    avgWaitMinutes: dining.avgWaitMinutes ?? undefined,
    tagIds: dining.tags.map((t: DiningTagItem) => t.id),
  }

  return (
    <div className="space-y-8">
      <PageHeader title={dining.name} description={dining.shortDesc}>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="rounded-xl" size="sm">
            <Link href="/manager/dining/feedback">
              <MessageSquare className="mr-2 h-4 w-4" />
              Reviews
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-xl" size="sm">
            <Link href={`/dining/${dining.slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              View Public Page
            </Link>
          </Button>
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className={`rounded-full text-xs px-3 py-1 ${AVAILABILITY_COLORS[dining.availability] ?? ""}`}>
          {dining.availability.replace("_", " ")}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-stone-500">Rating</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50">
              <Star className="h-5 w-5 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-stone-900">{dining.rating.toFixed(1)}</p>
            <p className="text-xs text-stone-500 mt-1">{dining.reviewCount} review{dining.reviewCount !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
      </div>

      <ManagerDiningImageManager diningId={dining.id} images={dining.images} />

      {reviewToken && <EstablishmentQRSection member={{ diningId: dining.id }} />}

      <div>
        <h2 className="text-xl font-semibold text-stone-900 mb-4">Edit Information</h2>
        <p className="text-sm text-stone-500 mb-6">
          You can update descriptions, pricing, hours, tags, and contact details. Availability and
          location are managed by the admin.
        </p>
        <ManagerDiningForm diningId={dining.id} defaultValues={defaultValues} tags={tags.filter((t) => t.isActive || dining.tags.some((x: DiningTagItem) => x.id === t.id))} />
      </div>
    </div>
  )
}
