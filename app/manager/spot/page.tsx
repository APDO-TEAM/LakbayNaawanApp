import type { Metadata } from "next"
import Link from "next/link"
import { MapPin, Star, Users, Store, ExternalLink } from "lucide-react"
import { getManagerSpot } from "@/lib/auth/ownership"
import { getSpotById } from "@/lib/services/tourist-spots.service"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { formatNumber } from "@/lib/utils/format"
import { ManagerSpotForm } from "@/components/features/manager/spot/manager-spot-form"
import { ManagerImageManager } from "@/components/features/manager/spot/manager-image-manager"
import { ManagerCottageRates } from "@/components/features/manager/spot/manager-cottage-rates"
import { ManagerFeeSchedule } from "@/components/features/manager/spot/manager-fee-schedule"
import { getFeeSchedules } from "@/lib/services/fee-schedule.service"
import { EstablishmentQRSection } from "@/components/features/qr/establishment-qr-section"

export const metadata: Metadata = {
  title: "My Tourist Spot",
  description: "View and manage your assigned tourist spot.",
}

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-700 border-emerald-200",
  DRAFT: "bg-amber-100 text-amber-700 border-amber-200",
  ARCHIVED: "bg-stone-100 text-stone-600 border-stone-200",
}

interface ManagerSpotPageProps {
  searchParams: Promise<{ spotId?: string }>
}

export default async function ManagerSpotPage({ searchParams }: ManagerSpotPageProps) {
  const { spotId } = await searchParams
  const spotSummary = await getManagerSpot(spotId)

  if (!spotSummary) {
    return (
      <div>
        <PageHeader title="My Tourist Spot" />
        <EmptyState
          icon={Store}
          title="No spot assigned yet"
          description="You have not been assigned to manage a tourist spot. Contact the system administrator to get assigned."
          className="mt-8"
        />
      </div>
    )
  }

  // Load full spot details for the form
  const [spot, feeSchedules] = await Promise.all([
    getSpotById(spotSummary.id),
    getFeeSchedules(spotSummary.id),
  ])
  if (!spot) return null

  const defaultValues = {
    shortDesc: spot.shortDesc ?? undefined,
    description: spot.description ?? undefined,
    openingTime: spot.openingTime ?? undefined,
    closingTime: spot.closingTime ?? undefined,
    contactPhone: spot.contactPhone ?? undefined,
    contactEmail: spot.contactEmail ?? undefined,
    facebookUrl: spot.facebookUrl ?? undefined,
    googleMapsUrl: spot.googleMapsUrl ?? undefined,
    safetyNotes: spot.safetyNotes ?? undefined,
    travelTips: spot.travelTips ?? undefined,
    rulesAndRegulations: spot.rulesAndRegulations ?? undefined,
  }

  const COTTAGE_KEYWORDS = ["cottage", "room", "hut", "kubo"]
  const cottageRates = spot.fareRates.filter((r) =>
    COTTAGE_KEYWORDS.some((k) => r.label.toLowerCase().includes(k))
  )

  return (
    <div className="space-y-8">
      <PageHeader title={spot.name} description={spot.shortDesc}>
        <Button asChild variant="outline" className="rounded-xl" size="sm">
          <Link href={`/destinations/${spot.slug}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="mr-2 h-4 w-4" />
            View Public Page
          </Link>
        </Button>
      </PageHeader>

      {/* Status + category */}
      <div className="flex flex-wrap gap-2">
        <Badge
          variant="outline"
          className={`rounded-full text-xs px-3 py-1 ${STATUS_COLORS[spot.status] ?? ""}`}
        >
          {spot.status}
        </Badge>
        {spot.category && (
          <Badge
            variant="outline"
            className="rounded-full text-xs px-3 py-1"
            style={{
              backgroundColor: spot.category.color + "18",
              color: spot.category.color,
              borderColor: spot.category.color + "40",
            }}
          >
            {spot.category.name}
          </Badge>
        )}
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-stone-500">Total Visits</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50">
              <Users className="h-5 w-5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-stone-900">{formatNumber(spot.visitCount)}</p>
            <p className="text-xs text-stone-500 mt-1">All-time check-ins</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-stone-500">Rating</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50">
              <Star className="h-5 w-5 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-stone-900">{spot.rating.toFixed(1)}</p>
            <p className="text-xs text-stone-500 mt-1">
              {spot.reviewCount} review{spot.reviewCount !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-stone-500">Location</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50">
              <MapPin className="h-5 w-5 text-sky-600" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-base font-semibold text-stone-900 leading-snug">
              {spot.barangay ?? "—"}
            </p>
            <p className="text-xs text-stone-500 mt-1">Naawan, Misamis Oriental</p>
          </CardContent>
        </Card>
      </div>

      {/* Image Manager */}
      <ManagerImageManager spotId={spot.id} images={spot.images} />

      {/* Entrance Fee Schedule */}
      <ManagerFeeSchedule spotId={spot.id} initialSchedules={feeSchedules} />

      {/* Cottage Rates */}
      <ManagerCottageRates spotId={spot.id} initialRates={cottageRates} />

      {/* Edit form */}
      <div>
        <h2 className="text-xl font-semibold text-stone-900 mb-4">Edit Information</h2>
        <p className="text-sm text-stone-500 mb-6">
          You can update descriptions, operating hours, contact details, tips, cottage rates, and
          entrance fee schedules. Status and category are managed by the admin.
        </p>
        <ManagerSpotForm spotId={spot.id} defaultValues={defaultValues} />
      </div>
      <EstablishmentQRSection member={{ spotId: spot.id }} />
    </div>
  )
}
