import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, BedDouble, Users, Check, Phone, Globe } from "lucide-react"
import { getAccommodationBySlug } from "@/lib/services/accommodations.service"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { formatCurrency } from "@/lib/utils/format"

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

/** One room's details (Revision Report §18.6). */
export default async function RoomDetailsPage({ params }: RoomPageProps) {
  const { slug, roomId } = await params
  const data = await load(slug, roomId)
  if (!data) notFound()
  const { place, room } = data
  const beds = room.bedCount || room.bedType
    ? [room.bedCount, room.bedType ? `${room.bedType} bed${(room.bedCount ?? 1) > 1 ? "s" : ""}` : `bed${(room.bedCount ?? 1) > 1 ? "s" : ""}`].filter(Boolean).join(" ")
    : null

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8">
        <Link href={`/accommodations/${place.slug}`} className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800">
          <ArrowLeft className="h-4 w-4" />{place.name} → Accommodation Details
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-stone-900">{room.name}</h1>
            <p className="text-stone-500 mt-1">{place.name}{place.accommodationType ? ` · ${place.accommodationType}` : ""}</p>
          </div>
          <p className="text-2xl font-bold text-stone-900">{formatCurrency(room.pricePerNight)} <span className="text-base font-normal text-stone-500">/ night</span></p>
        </div>
        {!room.isAvailable && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">This room isn&apos;t currently offered. Contact {place.name} for other options.</p>
        )}

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-4">Room Photos</h2>
              {room.imageUrls.length > 0 ? (
                <ImageGallery images={room.imageUrls.map((url, i) => ({ id: `${room.id}-${i}`, url, alt: `${room.name} photo ${i + 1}` }))} spotName={room.name} maxVisible={6} />
              ) : (
                <div className="flex h-40 items-center justify-center rounded-xl bg-sky-50 text-sm text-sky-700"><BedDouble className="mr-2 h-5 w-5" />Photos of this room are coming soon.</div>
              )}
            </div>

            {room.description && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-2">About this room</h2>
                <p className="text-stone-600 whitespace-pre-line">{room.description}</p>
              </div>
            )}

            {room.amenities.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-3">Room Amenities</h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {room.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2 text-sm text-stone-700"><Check className="h-4 w-4 text-emerald-600" />{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:sticky lg:top-6 self-start">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-sm font-semibold text-stone-900 mb-3">Room Information</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="flex items-center gap-1.5 text-stone-400"><Users className="h-4 w-4" />Max guests</dt><dd className="text-stone-700">{room.capacity}</dd>
                {beds && (<><dt className="flex items-center gap-1.5 text-stone-400"><BedDouble className="h-4 w-4" />Beds</dt><dd className="text-stone-700">{beds}</dd></>)}
                <dt className="text-stone-400">Room type</dt><dd className="text-stone-700">{room.name}</dd>
                <dt className="text-stone-400">Price</dt><dd className="text-stone-700">{formatCurrency(room.pricePerNight)} per night</dd>
              </dl>
            </div>
            {(place.contactPhone || place.facebookUrl) && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-2">
                <h2 className="text-sm font-semibold text-stone-900">Book or ask about this room</h2>
                {place.contactPhone && (
                  <a href={`tel:${place.contactPhone}`} className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"><Phone className="h-4 w-4" />Call {place.contactPhone}</a>
                )}
                {place.facebookUrl && (
                  <a href={place.facebookUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"><Globe className="h-4 w-4" />Message on Facebook</a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
