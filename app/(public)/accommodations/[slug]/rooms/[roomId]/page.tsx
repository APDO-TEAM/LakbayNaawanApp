import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ChevronRight, MapPin, BedDouble, Users, Check, FileText, Clock, Tag, Building2, Hotel } from "lucide-react"
import { getAccommodationBySlug } from "@/lib/services/accommodations.service"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { PhotoMosaic } from "@/components/shared/photo-mosaic"
import { ShareButton } from "@/components/shared/share-button"
import { ContactCard, LocationCard, InfoCard, ReservationNote, mapsUrlFor } from "@/components/features/accommodations/place-contact-cards"
import { formatCurrency } from "@/lib/utils/format"
import { formatTime12h } from "@/lib/utils/time"
import { bedsLabel } from "@/lib/utils/rooms"

interface RoomPageProps {
  params: Promise<{ slug: string; roomId: string }>
}

async function load(slug: string, roomId: string) {
  const place = await getAccommodationBySlug(slug)
  if (!place || place.status !== "PUBLISHED") return null
  const room = place.roomTypes.find((r) => r.id === roomId)
  return room ? { place, room } : null
}

export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
  const { slug, roomId } = await params
  const data = await load(slug, roomId)
  if (!data) return { title: "Room Not Found" }
  return { title: `${data.room.name} — ${data.place.name}`, description: data.room.description ?? data.place.shortDesc }
}

/** One room's details (Revision Report §18.6, v2 §6.5). */
export default async function RoomDetailsPage({ params }: RoomPageProps) {
  const { slug, roomId } = await params
  const data = await load(slug, roomId)
  if (!data) notFound()
  const { place, room } = data
  const beds = bedsLabel(room)
  const checkIn = formatTime12h(place.checkInTime)
  const checkOut = formatTime12h(place.checkOutTime)
  const location = [place.name, place.barangay, "Naawan, Misamis Oriental"].filter(Boolean).join(", ")

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-stone-500">
          <Link href="/" className="hover:text-stone-800">Home</Link><ChevronRight className="h-3.5 w-3.5" />
          <Link href="/accommodations" className="hover:text-stone-800">Stay</Link><ChevronRight className="h-3.5 w-3.5" />
          <Link href={`/accommodations/${place.slug}`} className="hover:text-stone-800">{place.name}</Link><ChevronRight className="h-3.5 w-3.5" />
          <span className="text-stone-800">{room.name}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <Link href={`/accommodations/${place.slug}`} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">
              <ArrowLeft className="h-4 w-4" />Back to {place.name}
            </Link>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <h1 className="text-3xl sm:text-4xl font-bold text-stone-900">{room.name}</h1>
                <p className="mt-1 flex items-center gap-1.5 text-stone-600"><MapPin className="h-4 w-4 text-stone-800" />{location}</p>
                {room.description && <p className="mt-2 text-stone-600 line-clamp-2">{room.description}</p>}
              </div>
              <ShareButton title={`${room.name} — ${place.name}`} className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50" />
            </div>
            {!room.isAvailable && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">This room isn&apos;t currently offered. Contact {place.name} for other options.</p>
            )}

            {room.imageUrls.length > 0 ? (
              <PhotoMosaic photos={room.imageUrls} alt={room.name} />
            ) : (
              <div className="flex h-56 items-center justify-center rounded-2xl bg-emerald-50 text-sm text-emerald-800"><BedDouble className="mr-2 h-5 w-5" />Photos of this room are coming soon.</div>
            )}

            {room.amenities.length > 0 && (
              <section aria-label="Room Amenities" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="flex items-center gap-2.5 text-lg font-semibold text-stone-900 mb-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><BedDouble className="h-5 w-5" /></span>Room Amenities
                </h2>
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {room.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-sm text-stone-700"><Check className="h-4 w-4 text-emerald-600" />{a}</li>
                  ))}
                </ul>
              </section>
            )}

            {room.description && (
              <section aria-label="Description" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="flex items-center gap-2.5 text-lg font-semibold text-stone-900 mb-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><FileText className="h-5 w-5" /></span>Description
                </h2>
                <p className="text-stone-600 leading-relaxed whitespace-pre-line">{room.description}</p>
              </section>
            )}

            {room.imageUrls.length > 5 && (
              <section id="gallery" aria-label="Room Photos" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 scroll-mt-20">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Room Photos</h2>
                <ImageGallery images={room.imageUrls.map((url, i) => ({ id: `${room.id}-${i}`, url, alt: `${room.name} photo ${i + 1}` }))} spotName={room.name} maxVisible={8} />
              </section>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <section aria-label="Price" className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 sm:p-5 space-y-3">
              <p className="text-4xl font-bold text-emerald-700">{formatCurrency(room.pricePerNight)} <span className="text-lg font-medium">/ night</span></p>
              <ReservationNote>For room availability and reservations, please contact the establishment through the information below.</ReservationNote>
            </section>
            <InfoCard
              icon={Hotel}
              title="Room Information"
              rows={[
                ...(room.category ? [{ label: "Room Type", value: room.category, icon: BedDouble }] : []),
                ...(place.accommodationType ? [{ label: "Accommodation Type", value: place.accommodationType, icon: Building2 }] : []),
                { label: "Maximum Guests", value: `${room.capacity} ${room.capacity === 1 ? "person" : "people"}`, icon: Users },
                ...(beds ? [{ label: "Beds", value: beds, icon: BedDouble }] : []),
                { label: "Price per Night", value: formatCurrency(room.pricePerNight), icon: Tag },
                ...(checkIn ? [{ label: "Check-in Time", value: checkIn, icon: Clock }] : []),
                ...(checkOut ? [{ label: "Check-out Time", value: checkOut, icon: Clock }] : []),
              ]}
            />
            <ContactCard place={place} />
            <LocationCard name={place.name} lat={place.lat} lng={place.lng} mapsUrl={mapsUrlFor(place)} />
          </aside>
        </div>
      </div>
    </div>
  )
}
