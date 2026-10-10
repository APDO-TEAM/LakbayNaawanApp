import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, MapPin, Globe, Phone, Search, BedDouble } from "lucide-react"
import { getPublishedAccommodations } from "@/lib/services/accommodations.service"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = {
  title: "Where to Stay",
  description: "Explore accommodations in Naawan, Misamis Oriental — inns, resorts, and guesthouses.",
}

export const dynamic = "force-dynamic"

interface AccommodationsPageProps {
  searchParams: Promise<{ search?: string }>
}

type AccommodationItem = Awaited<ReturnType<typeof getPublishedAccommodations>>["accommodations"][number]

export default async function AccommodationsPage({ searchParams }: AccommodationsPageProps) {
  const params = await searchParams
  const search = params.search

  const { accommodations, total } = await getPublishedAccommodations({ search, pageSize: 50 })

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100">
              <Hotel className="h-5 w-5 text-sky-600" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">
              Where to Stay
            </h1>
          </div>
          <p className="text-base sm:text-lg text-stone-600 mt-2 mb-6">
            {total} accommodation{total !== 1 ? "s" : ""} — inns, resorts, and guesthouses in Naawan
          </p>

          <form method="GET" className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
            <input
              name="search"
              defaultValue={search}
              placeholder="Search accommodations…"
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </form>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {accommodations.length === 0 ? (
          <EmptyState
            icon={Hotel}
            title="No accommodations found"
            description="Try adjusting your search. More places to stay are being added regularly."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {accommodations.map((place: AccommodationItem) => {
              const minPrice = place.roomTypes.length > 0
                ? Math.min(...place.roomTypes.map((r) => r.pricePerNight))
                : null
              const hasLinksRow = place.googleMapsUrl || place.facebookUrl || place.contactPhone
              return (
                <div
                  key={place.id}
                  className="group bg-white rounded-2xl border border-stone-100 overflow-hidden hover:shadow-md hover:border-stone-200 transition-all"
                >
                  {/* Entire card body is one link to the detail page — the links
                      row below is deliberately kept outside this <Link> since
                      nesting <a> inside <a> is invalid HTML and breaks on render. */}
                  <Link href={`/accommodations/${place.slug}`} className="block">
                    <div className="relative h-40 bg-stone-100 overflow-hidden">
                      {place.coverImage ? (
                        <Image
                          src={place.coverImage}
                          alt={place.name}
                          fill
                          className="object-cover"
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-sky-50">
                          <Hotel className="h-10 w-10 text-sky-200" />
                        </div>
                      )}
                      {minPrice != null && (
                        <div className="absolute top-3 right-3">
                          <span className="inline-flex items-center rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white">
                            from ₱{minPrice}/night
                          </span>
                        </div>
                      )}
                    </div>

                    <div className={hasLinksRow ? "p-4 pb-0" : "p-4"}>
                      <h3 className="font-bold text-stone-900 text-base leading-tight mb-1 group-hover:text-emerald-700 transition-colors">
                        {place.name}
                      </h3>
                      <p className="text-sm text-stone-500 line-clamp-2 mb-2">{place.shortDesc}</p>

                      {place.roomTypes.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-2">
                          <BedDouble className="h-3.5 w-3.5 text-stone-400" />
                          {place.roomTypes.length} room type{place.roomTypes.length !== 1 ? "s" : ""}
                        </div>
                      )}

                      <div className="flex items-start gap-1.5 text-xs text-stone-500 mb-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-stone-400" />
                        <span>{place.barangay ? `${place.barangay}, ` : ""}{place.address}</span>
                      </div>
                    </div>
                  </Link>

                  {/* Links row — sits outside the card <Link> above so these
                      <a> tags don't end up nested inside another <a>. */}
                  {hasLinksRow && (
                    <div className="flex items-center gap-2 flex-wrap px-4 pt-3 pb-4 mt-3 border-t border-stone-100">
                      {place.googleMapsUrl && (
                        <a
                          href={place.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        >
                          <MapPin className="h-3 w-3" />
                          View on Map
                        </a>
                      )}
                      {place.facebookUrl && (
                        <a
                          href={place.facebookUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                        >
                          <Globe className="h-3 w-3" />
                          Facebook
                        </a>
                      )}
                      {place.contactPhone && (
                        <a
                          href={`tel:${place.contactPhone}`}
                          className="flex items-center gap-1.5 rounded-lg bg-stone-50 border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors"
                        >
                          <Phone className="h-3 w-3" />
                          Call
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
