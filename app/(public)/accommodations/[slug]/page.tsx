import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ChevronRight, MapPin, BedDouble, Users, Star, BadgeCheck, Building2, Sparkles, ChevronDown, Images, Hotel } from "lucide-react"
import { getAccommodationBySlug } from "@/lib/services/accommodations.service"
import { getAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { PhotoMosaic } from "@/components/shared/photo-mosaic"
import { AmenityIcon } from "@/components/shared/amenity-icon"
import { ContactCard, LocationCard, InfoCard, mapsUrlFor } from "@/components/features/accommodations/place-contact-cards"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { formatTime12h } from "@/lib/utils/time"
import { bedsLabel } from "@/lib/utils/rooms"
import { ShareButton } from "@/components/shared/share-button"

type AccommodationDetail = NonNullable<Awaited<ReturnType<typeof getAccommodationBySlug>>>
type RoomTypeItem = AccommodationDetail["roomTypes"][number]

const ROOMS_SHOWN = 5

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

function RoomRow({ room, slug }: { room: RoomTypeItem; slug: string }) {
  const beds = bedsLabel(room)
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 rounded-xl border p-3 ${room.isAvailable ? "border-stone-200" : "border-stone-100 bg-stone-50 opacity-70"}`}>
      <div className="relative h-28 sm:h-20 w-full sm:w-32 shrink-0 overflow-hidden rounded-lg bg-emerald-50">
        {room.imageUrls[0] ? (
          <Image src={room.imageUrls[0]} alt={room.name} fill sizes="128px" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center"><BedDouble className="h-6 w-6 text-emerald-200" /></div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-stone-900">{room.name}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500 mt-1">
          <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />Good for {room.capacity}</span>
          {beds && <span className="flex items-center gap-1.5"><BedDouble className="h-4 w-4" />{beds}</span>}
          {!room.isAvailable && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-600">Not available</span>}
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
        <p className="text-lg font-bold text-emerald-700">{formatCurrency(room.pricePerNight)} <span className="text-xs font-medium">/ night</span></p>
        <Link href={`/accommodations/${slug}/rooms/${room.id}`}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-700"
          aria-label={`View Details — ${room.name}`}>
          View Details
        </Link>
      </div>
    </div>
  )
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
  const coverImage = place.images.find((i) => i.isCover)?.url ?? place.coverImage ?? place.images[0]?.url ?? null
  const photos = [...new Set([coverImage, ...place.images.map((i) => i.url)].filter((u): u is string => !!u))]
  const sortedRoomTypes = [...place.roomTypes].sort((a, b) => a.pricePerNight - b.pricePerNight)
  const location = `${place.barangay ? `${place.barangay}, ` : ""}Naawan, Misamis Oriental`

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-stone-500">
          <Link href="/" className="hover:text-stone-800">Home</Link><ChevronRight className="h-3.5 w-3.5" />
          <Link href="/accommodations" className="hover:text-stone-800">Stay</Link><ChevronRight className="h-3.5 w-3.5" />
          <span className="text-stone-800">{place.name}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-stone-900 leading-tight">{place.name}</h1>
              <BadgeCheck className="h-7 w-7 shrink-0 text-emerald-600" role="img" aria-label="Verified by the Naawan Tourism Office" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-600">
              <span className="flex items-center gap-1"><MapPin className="h-4 w-4 text-stone-800" />{location}</span>
              {place.accommodationType && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">{place.accommodationType}</span>}
              {place.rating > 0 && (
                <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="font-semibold text-stone-900">{place.rating.toFixed(1)}</span> ({place.reviewCount} reviews)</span>
              )}
            </div>
            {place.shortDesc && <p className="mt-2 text-stone-600">{place.shortDesc}</p>}
          </div>
          <ShareButton title={place.name} className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50" />
        </div>

        {photos.length > 0 ? (
          <PhotoMosaic photos={photos} alt={place.name} />
        ) : (
          <div className="flex h-56 items-center justify-center rounded-2xl bg-emerald-50"><Hotel className="h-12 w-12 text-emerald-200" /></div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            {place.amenities.length > 0 && (
              <section aria-label="Amenities" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="flex items-center gap-2.5 text-lg font-semibold text-stone-900 mb-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Sparkles className="h-5 w-5" /></span>Amenities
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {place.amenities.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-700">
                      <AmenityIcon icon={a.icon} className="h-4 w-4 text-stone-500" />{a.name}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {sortedRoomTypes.length > 0 && (
              <section id="rooms" aria-label="Room Accommodations" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 scroll-mt-20">
                <div className="flex items-start gap-2.5 mb-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><BedDouble className="h-5 w-5" /></span>
                  <div>
                    <h2 className="text-lg font-semibold text-stone-900">Room Accommodations</h2>
                    <p className="text-sm text-stone-500">Choose from the available room types and rates.</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {sortedRoomTypes.slice(0, ROOMS_SHOWN).map((room) => <RoomRow key={room.id} room={room} slug={place.slug} />)}
                </div>
                {sortedRoomTypes.length > ROOMS_SHOWN && (
                  <details className="group mt-3">
                    <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 group-open:hidden">
                      Show More Rooms ({sortedRoomTypes.length - ROOMS_SHOWN}) <ChevronDown className="h-4 w-4" />
                    </summary>
                    <div className="space-y-3">
                      {sortedRoomTypes.slice(ROOMS_SHOWN).map((room) => <RoomRow key={room.id} room={room} slug={place.slug} />)}
                    </div>
                  </details>
                )}
              </section>
            )}

            <section aria-label="About" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-2">About {place.name}</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{place.description}</p>
            </section>

            {photos.length > 1 && (
              <section id="gallery" aria-label="Photos" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 scroll-mt-20">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 mb-4"><Images className="h-5 w-5 text-emerald-600" />Photos</h2>
                <ImageGallery images={place.images} spotName={place.name} maxVisible={8} />
              </section>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <ContactCard place={place} />
            <LocationCard name={place.name} lat={place.lat} lng={place.lng} mapsUrl={mapsUrlFor(place)} />
            <InfoCard
              icon={Building2}
              title="Accommodation Information"
              rows={[
                ...(place.accommodationType ? [{ label: "Type", value: <span className="text-emerald-700">{place.accommodationType}</span> }] : []),
                { label: "Address", value: place.address },
                ...(checkIn ? [{ label: "Check-in Time", value: checkIn }] : []),
                ...(checkOut ? [{ label: "Check-out Time", value: checkOut }] : []),
              ]}
            />
          </aside>
        </div>

        {/* Reviews — only from guests who scanned the property's QR code (#44) */}
        <section aria-label="Reviews" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Star className="h-5 w-5" /></span>
              <div>
                <h2 className="text-lg font-semibold text-stone-900">Reviews</h2>
                <p className="text-sm text-stone-500">What guests who stayed here are saying — reviews come from the QR code at the property.</p>
              </div>
            </div>
            {place.reviewCount > 0 && (
              <div className="text-right">
                <p className="flex items-center justify-end gap-1.5"><Star className="h-5 w-5 fill-amber-400 text-amber-400" /><span className="text-2xl font-bold text-stone-900">{place.rating.toFixed(1)}</span><span className="text-sm text-stone-500">out of 5</span></p>
                <p className="text-xs text-stone-500">Based on {place.reviewCount} review{place.reviewCount !== 1 ? "s" : ""}</p>
              </div>
            )}
          </div>
          {approvedReviews.length === 0 ? (
            <p className="text-sm text-stone-400">No reviews yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {approvedReviews.map((review) => (
                <article key={review.id} className="rounded-xl border border-stone-100 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                        {(review.visitorName?.trim() || "A").charAt(0).toUpperCase()}
                      </span>
                      <p className="text-sm font-semibold text-stone-900">{review.visitorName?.trim() || "Anonymous"}</p>
                    </div>
                    <p className="text-xs text-stone-400">{formatDate(review.createdAt)}</p>
                  </div>
                  <p className="mt-2 flex gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-4 w-4 ${i < review.rating ? "fill-amber-400 text-amber-400" : "text-stone-200"}`} />)}
                  </p>
                  {review.comment && <p className="mt-2 text-sm text-stone-600">{review.comment}</p>}
                  {review.managerReply && (
                    <div className="mt-3 rounded-lg bg-stone-50 border border-stone-100 px-3 py-2">
                      <p className="text-xs font-semibold text-stone-700 mb-0.5">Response from management</p>
                      <p className="text-xs text-stone-500">{review.managerReply}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
          {totalReviews > 6 && <p className="mt-3 text-xs text-stone-400">Showing 6 of {totalReviews} reviews</p>}
        </section>
      </div>
    </div>
  )
}
