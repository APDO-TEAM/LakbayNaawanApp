import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, Star, ExternalLink, MapPin } from "lucide-react"
import { getManagerAccommodation } from "@/lib/auth/ownership"
import { getAccommodationById, getAccommodationReviewToken } from "@/lib/services/accommodations.service"
import { AccommodationReviewQRCard } from "@/components/features/accommodations/accommodation-review-qr-card"
import { getAmenities } from "@/lib/services/amenities.service"
import { getAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { ACCOMMODATION_STATUS_LABELS } from "@/lib/validations/accommodation.schema"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { ManagerAccommodationImageManager } from "@/components/features/manager/accommodations/manager-accommodation-image-manager"
import { ManagerAccommodationSectionForm, type ManagerAccommodationValues } from "@/components/features/manager/accommodations/manager-accommodation-section-form"
import { ManagerRoomsPanel } from "@/components/features/manager/accommodations/manager-rooms-panel"
import { formatDate } from "@/lib/utils/format"

export const metadata: Metadata = {
  title: "Accommodation Management",
  description: "Manage your accommodation's public listing.",
}

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-700 border-emerald-200",
  DRAFT: "bg-amber-100 text-amber-700 border-amber-200",
  ARCHIVED: "bg-stone-100 text-stone-600 border-stone-200",
}

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "rooms", label: "Rooms" },
  { value: "photos", label: "Photos" },
  { value: "amenities", label: "Amenities" },
  { value: "contact", label: "Contact & Location" },
  { value: "reviews", label: "Reviews" },
] as const

interface ManagerAccommodationPageProps {
  searchParams: Promise<{ accommodationId?: string; tab?: string }>
}

/** Accommodation Management panel (Revision Report §18.9). */
export default async function ManagerAccommodationPage({ searchParams }: ManagerAccommodationPageProps) {
  const { accommodationId, tab } = await searchParams
  const accommodationSummary = await getManagerAccommodation(accommodationId)

  if (!accommodationSummary) {
    return (
      <div>
        <PageHeader title="Accommodation Management" />
        <EmptyState icon={Hotel} title="No accommodation assigned" description="You have not been assigned to manage an accommodation. Contact the system administrator to get assigned." className="mt-8" />
      </div>
    )
  }

  const [accommodation, amenities, reviews, reviewToken] = await Promise.all([
    getAccommodationById(accommodationSummary.id),
    getAmenities(true),
    getAccommodationFeedback({ accommodationId: accommodationSummary.id, page: 1, pageSize: 10 }),
    getAccommodationReviewToken(accommodationSummary.id),
  ])
  if (!accommodation) return null

  const initial: ManagerAccommodationValues = {
    name: accommodation.name,
    accommodationType: accommodation.accommodationType ?? "",
    shortDesc: accommodation.shortDesc,
    description: accommodation.description,
    checkInTime: accommodation.checkInTime ?? "",
    checkOutTime: accommodation.checkOutTime ?? "",
    amenityIds: accommodation.amenities.map((a) => a.id),
    contactPhone: accommodation.contactPhone ?? "",
    contactEmail: accommodation.contactEmail ?? "",
    website: accommodation.website ?? "",
    facebookUrl: accommodation.facebookUrl ?? "",
    googleMapsUrl: accommodation.googleMapsUrl ?? "",
    address: accommodation.address,
    barangay: accommodation.barangay ?? "",
    lat: accommodation.lat,
    lng: accommodation.lng,
  }
  const activeTab = TABS.some((t) => t.value === tab) ? tab! : "overview"

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden flex flex-col sm:flex-row">
        <div className="relative h-36 sm:h-auto sm:w-56 shrink-0 bg-sky-50">
          {accommodation.coverImage ? <Image src={accommodation.coverImage} alt={accommodation.name} fill sizes="224px" className="object-cover" priority />
            : <div className="flex h-full items-center justify-center"><Hotel className="h-10 w-10 text-sky-200" /></div>}
        </div>
        <div className="flex-1 p-4 sm:p-6 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-stone-900">{accommodation.name}</h1>
              <p className="flex items-center gap-1 text-sm text-stone-500"><MapPin className="h-4 w-4" />{accommodation.barangay ? `${accommodation.barangay}, ` : ""}Naawan, Misamis Oriental</p>
            </div>
            <Button asChild variant="outline" className="rounded-xl" size="sm">
              <Link href={`/accommodations/${accommodation.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" />View Public Page</Link>
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={`rounded-full text-xs px-3 py-1 ${STATUS_COLORS[accommodation.status] ?? ""}`}>
              {ACCOMMODATION_STATUS_LABELS[accommodation.status as keyof typeof ACCOMMODATION_STATUS_LABELS] ?? accommodation.status}
            </Badge>
            {accommodation.accommodationType && <Badge variant="outline" className="rounded-full text-xs px-3 py-1">{accommodation.accommodationType}</Badge>}
            <span className="flex items-center gap-1 text-sm text-stone-600"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{accommodation.rating.toFixed(1)} · {accommodation.reviewCount} review{accommodation.reviewCount !== 1 ? "s" : ""}</span>
          </div>
          <p className="text-xs text-stone-400">Status is set by the Tourism Office.</p>
        </div>
      </div>

      <Tabs defaultValue={activeTab} className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-stone-100 p-1 rounded-xl">
          {TABS.map((t) => <TabsTrigger key={t.value} value={t.value} className="rounded-lg text-xs sm:text-sm px-3 py-1.5">{t.label}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <ManagerAccommodationSectionForm accommodationId={accommodation.id} section="overview" initial={initial} />
        </TabsContent>
        <TabsContent value="rooms" className="mt-4">
          <ManagerRoomsPanel accommodationId={accommodation.id} rooms={accommodation.roomTypes} />
        </TabsContent>
        <TabsContent value="photos" className="mt-4">
          <ManagerAccommodationImageManager accommodationId={accommodation.id} images={accommodation.images} />
          <p className="mt-2 text-xs text-stone-400">Room-specific photos are managed inside each room (Rooms tab).</p>
        </TabsContent>
        <TabsContent value="amenities" className="mt-4">
          <ManagerAccommodationSectionForm accommodationId={accommodation.id} section="amenities" initial={initial} amenities={amenities.map((a) => ({ id: a.id, name: a.name }))} />
        </TabsContent>
        <TabsContent value="contact" className="mt-4">
          <ManagerAccommodationSectionForm accommodationId={accommodation.id} section="contact" initial={initial} />
        </TabsContent>
        <TabsContent value="reviews" className="mt-4 space-y-4">
          {reviewToken && <AccommodationReviewQRCard accommodationId={accommodation.id} reviewToken={reviewToken} name={accommodation.name} />}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-stone-900">Reviews ({reviews.total})</h2>
              <Button asChild size="sm" variant="outline" className="rounded-xl"><Link href="/manager/accommodations/feedback">Reply to reviews</Link></Button>
            </div>
            <p className="text-xs text-stone-400">Ratings and review text can&apos;t be edited — you can reply from the reviews page.</p>
            {reviews.feedback.length === 0 ? <p className="text-sm text-stone-400">No reviews yet.</p> : (
              <ul className="divide-y divide-stone-100">
                {reviews.feedback.map((r) => (
                  <li key={r.id} className="py-3">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-stone-900">{r.visitorName?.trim() || "Anonymous"}</span>
                      <span className="flex items-center gap-2 text-xs text-stone-500"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{r.rating} · {formatDate(r.createdAt)} · {r.isApproved ? "Public" : "Pending approval"}</span>
                    </div>
                    {r.comment && <p className="text-sm text-stone-600 mt-1">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
