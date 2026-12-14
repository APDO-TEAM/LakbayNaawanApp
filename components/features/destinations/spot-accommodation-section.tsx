import Image from "@/components/shared/safe-image"
import Link from "next/link"
import { BedDouble, Users, ArrowRight } from "lucide-react"
import { formatCurrency } from "@/lib/utils/format"

interface SpotAccommodation {
  name: string
  slug: string
  roomTypes: { id: string; name: string; capacity: number; pricePerNight: number; bedCount: number | null; bedType: string | null; imageUrls: string[] }[]
}

const MAX_ROOMS = 3

/**
 * "Accommodation at <spot>" on a destination page (Revision Report v2 §6.6).
 * Reads the accommodation's own room records — nothing is copied — and links
 * to the existing Room Details page.
 */
export function SpotAccommodationSection({ spotName, accommodations }: { spotName: string; accommodations: SpotAccommodation[] }) {
  const withRooms = accommodations.filter((a) => a.roomTypes.length > 0)
  if (withRooms.length === 0) return null

  return (
    <>
      {withRooms.map((acc) => (
        <section key={acc.slug} id="accommodation" className="scroll-mt-32 bg-white rounded-2xl border border-stone-100 p-4 sm:p-6" aria-label={`Accommodation at ${spotName}`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><BedDouble className="h-4 w-4" /></span>
              Accommodation at {spotName}
            </h2>
            {acc.roomTypes.length > MAX_ROOMS && (
              <Link href={`/accommodations/${acc.slug}#rooms`} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
                View All Rooms <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {acc.roomTypes.slice(0, MAX_ROOMS).map((room) => (
              <div key={room.id} className="flex flex-col overflow-hidden rounded-xl border border-stone-200">
                <div className="relative aspect-[4/3] bg-sky-50">
                  {room.imageUrls[0] ? (
                    <Image src={room.imageUrls[0]} alt={room.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center"><BedDouble className="h-8 w-8 text-sky-200" /></div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <p className="font-semibold text-stone-900">{room.name}</p>
                  <p className="flex items-center gap-1 text-xs text-stone-500 mt-1"><Users className="h-3.5 w-3.5" />Up to {room.capacity} guest{room.capacity !== 1 ? "s" : ""}</p>
                  {(room.bedCount || room.bedType) && (
                    <p className="flex items-center gap-1 text-xs text-stone-500"><BedDouble className="h-3.5 w-3.5" />{[room.bedCount, room.bedType ? `${room.bedType} bed${(room.bedCount ?? 1) > 1 ? "s" : ""}` : "bed(s)"].filter(Boolean).join(" ")}</p>
                  )}
                  <p className="mt-2 text-sm"><span className="font-bold text-stone-900">{formatCurrency(room.pricePerNight)}</span> <span className="text-stone-500">per night</span></p>
                  <Link href={`/accommodations/${acc.slug}/rooms/${room.id}`} className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">
                    View Details <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
