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
import { formatTime12h } from "@/lib/utils/time"
import { ShareButton } from "@/components/shared/share-button"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"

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

  const { feedback: approvedReviews, total: totalReviews } = await getAccommodationFeedback({
    accommodationId: place.id,
    approvedOnly: true,
    page: 1,
    pageSize: 6,
  })
  const checkIn = formatTime12h(place.checkInTime)
  const checkOut = formatTime12h(place.checkOutTime)
  const mapsUrl = place.googleMapsUrl || (place.lat != null && place.lng != null ? `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}` : null)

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
            {place.shortDesc && <p className="mt-1 max-w-2xl text-white/85">{place.shortDesc}</p>}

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
                {place.barangay ? `${place.barangay}, ` : ""}Naawan, Misamis Oriental
              </div>
              {place.accommodationType && (
                <Badge variant="outline" className="rounded-full border-white/40 bg-white/10 text-white">{place.accommodationType}</Badge>
              )}
              <ShareButton title={place.name} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-white hover:bg-white/25" />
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
            </div>

            {place.amenities.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-3">Amenities</h2>
                <div className="flex flex-wrap gap-2">
                  {place.amenities.map((a: AccommodationAmenityItem) => (
                    <Badge key={a.id} variant="outline" className="rounded-full px-3 py-1.5 text-sm border-stone-200">{a.name}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Gallery */}
            {otherImages.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Photos</h2>
                <ImageGallery images={otherImages} spotName={place.name} maxVisible={6} />
              </div>
            )}

            {/* Room Types */}
            {sortedRoomTypes.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
                  <BedDouble className="h-5 w-5 text-sky-600" />
                  Rooms
                </h2>
                <div className="space-y-3">
                  {sortedRoomTypes.map((room: RoomTypeItem) => (
                    <div
                      key={room.id}
                      className={`flex items-center gap-4 rounded-xl border p-3 ${
                        room.isAvailable ? "border-stone-200" : "border-stone-100 bg-stone-50 opacity-60"
                      }`}
                    >
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-sky-50">
                        {room.imageUrls[0] ? (
                          <Image src={room.imageUrls[0]} alt={room.name} fill sizes="96px" className="object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center"><BedDouble className="h-6 w-6 text-sky-200" /></div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-stone-900">{room.name}</p>
                        <div className="flex flex-wrap items-center gap-x-3 text-xs text-stone-500 mt-1">
                          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />Up to {room.capacity} guest{room.capacity !== 1 ? "s" : ""}</span>
                          {(room.bedCount || room.bedType) && (
                            <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{[room.bedCount, room.bedType ? `${room.bedType} bed${(room.bedCount ?? 1) > 1 ? "s" : ""}` : "bed(s)"].filter(Boolean).join(" ")}</span>
                          )}
                        </div>
                        <Link href={`/accommodations/${place.slug}/rooms/${room.id}`} className="mt-1 inline-block text-xs font-semibold text-emerald-700 hover:underline">
                          View Details →
                        </Link>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-stone-900">{formatCurrency(room.pricePerNight)}</p>
                        <p className="text-xs text-stone-400">per night</p>
                        {!room.isAvailable && (
                          <Badge variant="outline" className="mt-1 rounded-full text-[10px] bg-stone-100 text-stone-500">Not available</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-base font-bold text-stone-900 mb-2">Accommodation Reviews</h2>
              {place.reviewCount > 0 && (
                <p className="flex items-center gap-1.5 text-sm text-stone-600 mb-4">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="font-semibold text-stone-900">{place.rating.toFixed(1)} out of 5</span>
                  <span className="text-stone-400">· Based on {place.reviewCount} review{place.reviewCount !== 1 ? "s" : ""}</span>
                </p>
              )}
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
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-3" aria-label="Accommodation information">
              <h2 className="text-sm font-semibold text-stone-900">Accommodation Information</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                {place.accommodationType && (<><dt className="text-stone-400">Type</dt><dd className="text-stone-700">{place.accommodationType}</dd></>)}
                <dt className="text-stone-400">Address</dt><dd className="text-stone-700">{place.address}</dd>
                {checkIn && (<><dt className="text-stone-400">Check-in</dt><dd className="text-stone-700">{checkIn}</dd></>)}
                {checkOut && (<><dt className="text-stone-400">Check-out</dt><dd className="text-stone-700">{checkOut}</dd></>)}
              </dl>
            </div>

            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-4">
              <h2 className="text-sm font-semibold text-stone-900">Location &amp; Contact</h2>
              {place.lat != null && place.lng != null && <LocationMapPreview lat={place.lat} lng={place.lng} label={place.name} />}
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                <p className="text-stone-600">{place.address}{place.barangay && !place.address.includes(place.barangay) ? ` (Brgy. ${place.barangay})` : ""}</p>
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
                {mapsUrl && (
                  <a
                    href={mapsUrl}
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
                {!mapsUrl && !place.facebookUrl && !place.website && !place.contactPhone && (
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
