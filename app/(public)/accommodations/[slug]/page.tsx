import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import {
  Hotel,
  MapPin,
  Globe,
  Phone,
  Mail,
  ArrowLeft,
  BedDouble,
  Users,
  Star,
  ThumbsUp,
  ThumbsDown,
  Minus,
} from "lucide-react"
import { getAccommodationBySlug } from "@/lib/services/accommodations.service"
import { getAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { AccommodationFeedbackForm } from "@/components/features/accommodations/accommodation-feedback-form"
import { formatCurrency } from "@/lib/utils/format"

type AccommodationDetail = NonNullable<Awaited<ReturnType<typeof getAccommodationBySlug>>>
type AccommodationImageItem = AccommodationDetail["images"][number]
type AccommodationAmenityItem = AccommodationDetail["amenities"][number]
type RoomTypeItem = AccommodationDetail["roomTypes"][number]
type AccommodationFeedbackItem = Awaited<ReturnType<typeof getAccommodationFeedback>>["feedback"][number]

interface AccommodationDetailPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: AccommodationDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const place = await getAccommodationBySlug(slug)
  if (!place || place.status !== "PUBLISHED") return { title: "Accommodation Not Found" }

  return {
    title: place.name,
    description: place.shortDesc,
    openGraph: {
      title: `${place.name} | LakbayNaawan`,
      description: place.shortDesc,
      images: place.coverImage ? [{ url: place.coverImage }] : [],
      type: "article",
    },
  }
}

export default async function AccommodationDetailPage({ params }: AccommodationDetailPageProps) {
  const { slug } = await params
  const place = await getAccommodationBySlug(slug)
  if (!place || place.status !== "PUBLISHED") notFound()

  const { feedback: rawReviews, total: totalReviews } = await getAccommodationFeedback({
    accommodationId: place.id,
    page: 1,
    pageSize: 12,
  })
  const approvedReviews = rawReviews.filter((r) => r.isApproved).slice(0, 6)

  const coverImage = place.images.find((i: AccommodationImageItem) => i.isCover)?.url ?? place.coverImage ?? place.images[0]?.url ?? null
  const otherImages = place.images.filter((i: AccommodationImageItem) => i.url !== coverImage)
  const sortedRoomTypes = [...place.roomTypes].sort((a, b) => a.pricePerNight - b.pricePerNight)

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative h-56 sm:h-72 lg:h-[380px] overflow-hidden">
        {coverImage ? (
          <Image src={coverImage} alt={place.name} fill className="object-cover" priority sizes="100vw" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-sky-600/80 to-emerald-500/60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link
              href="/accommodations"
              className="inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Where to Stay
            </Link>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
              {place.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 mt-2 text-white/80 text-sm">
              {place.rating > 0 && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="font-medium text-white">{place.rating.toFixed(1)}</span>
                  <span>({place.reviewCount} reviews)</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {place.barangay ? `${place.barangay}, ` : ""}Naawan
              </div>
              {sortedRoomTypes.length > 0 && (
                <div className="flex items-center gap-1">
                  <BedDouble className="h-4 w-4" />
                  from {formatCurrency(sortedRoomTypes[0].pricePerNight)}/night
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* About */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{place.description}</p>

              {place.amenities.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {place.amenities.map((a: AccommodationAmenityItem) => (
                    <Badge key={a.id} variant="outline" className="rounded-full px-3 py-1.5 text-sm border-stone-200">
                      {a.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Gallery */}
            {otherImages.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Photos</h2>
                <ImageGallery images={otherImages} spotName={place.name} />
              </div>
            )}

            {/* Room Types */}
            {sortedRoomTypes.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
                  <BedDouble className="h-5 w-5 text-sky-600" />
                  Room Types
                </h2>
                <div className="space-y-3">
                  {sortedRoomTypes.map((room: RoomTypeItem) => (
                    <div
                      key={room.id}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                        room.isAvailable ? "border-stone-200" : "border-stone-100 bg-stone-50 opacity-60"
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-stone-900">{room.name}</p>
                        {room.description && <p className="text-sm text-stone-500 mt-0.5">{room.description}</p>}
                        <div className="flex items-center gap-1 text-xs text-stone-500 mt-1">
                          <Users className="h-3.5 w-3.5" />
                          Up to {room.capacity} guest{room.capacity !== 1 ? "s" : ""}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-stone-900">{formatCurrency(room.pricePerNight)}</p>
                        <p className="text-xs text-stone-400">per night</p>
                        {!room.isAvailable && (
                          <Badge variant="outline" className="mt-1 rounded-full text-[10px] bg-stone-100 text-stone-500">
                            Unavailable
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-base font-bold text-stone-900 mb-4">Visitor Reviews</h2>
              {approvedReviews.length === 0 ? (
                <p className="text-sm text-stone-400 mb-6">No reviews yet — be the first to share your experience.</p>
              ) : (
                <div className="space-y-4 mb-6">
                  {approvedReviews.map((review: AccommodationFeedbackItem) => (
                    <div key={review.id} className="border-b border-stone-100 last:border-0 pb-4 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-stone-900">
                          {review.visitorName?.trim() || "Anonymous"}
                        </p>
                        <div className="flex items-center gap-1">
                          {review.sentiment === "POSITIVE" && <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />}
                          {review.sentiment === "NEGATIVE" && <ThumbsDown className="h-3.5 w-3.5 text-red-500" />}
                          {review.sentiment === "NEUTRAL" && <Minus className="h-3.5 w-3.5 text-stone-400" />}
                          <span className="flex items-center gap-0.5 text-xs font-medium text-stone-600">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {review.rating}
                          </span>
                        </div>
                      </div>
                      {review.comment && <p className="text-sm text-stone-600">{review.comment}</p>}
                      {review.managerReply && (
                        <div className="mt-2 ml-4 rounded-xl bg-stone-50 border border-stone-100 px-3 py-2">
                          <p className="text-xs font-semibold text-stone-700 mb-0.5">Response from management</p>
                          <p className="text-xs text-stone-500">{review.managerReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                  {totalReviews > 6 && (
                    <p className="text-xs text-stone-400">Showing 6 of {totalReviews} reviews</p>
                  )}
                </div>
              )}
              <Separator className="mb-6" />
              <h3 className="text-sm font-semibold text-stone-900 mb-3">Write a Review</h3>
              <AccommodationFeedbackForm accommodationId={place.id} accommodationName={place.name} />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4 lg:sticky lg:top-6 self-start">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-4">
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                <p className="text-stone-600">{place.barangay ? `${place.barangay}, ` : ""}{place.address}</p>
              </div>

              {place.contactPhone && (
                <a href={`tel:${place.contactPhone}`} className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-700">
                  <Phone className="h-4 w-4 text-stone-400 shrink-0" />
                  {place.contactPhone}
                </a>
              )}

              {place.contactEmail && (
                <a href={`mailto:${place.contactEmail}`} className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-700">
                  <Mail className="h-4 w-4 text-stone-400 shrink-0" />
                  {place.contactEmail}
                </a>
              )}

              {place.website && (
                <a href={place.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-sky-600 hover:underline">
                  <Globe className="h-4 w-4 shrink-0" />
                  Visit Website
                </a>
              )}

              <Separator />

              <div className="flex flex-col gap-2">
                {place.googleMapsUrl && (
                  <a
                    href={place.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                  >
                    <MapPin className="h-4 w-4" />
                    View on Google Maps
                  </a>
                )}
                {place.facebookUrl && (
                  <a
                    href={place.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                  >
                    <Globe className="h-4 w-4" />
                    Facebook Page
                  </a>
                )}
                {!place.googleMapsUrl && !place.facebookUrl && !place.website && !place.contactPhone && (
                  <div className="flex items-center gap-2 text-xs text-stone-400">
                    <Hotel className="h-4 w-4" />
                    No additional contact info available.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
