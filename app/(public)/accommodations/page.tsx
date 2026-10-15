import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, MapPin, Search, ArrowRight } from "lucide-react"
import { getPublishedAccommodations } from "@/lib/services/accommodations.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { EmptyState } from "@/components/shared/empty-state"
import { formatCurrency } from "@/lib/utils/format"

export const metadata: Metadata = {
  title: "Where to Stay",
  description: "Explore accommodations in Naawan, Misamis Oriental — inns, resorts, and guesthouses.",
}

export const dynamic = "force-dynamic"

const PRICE_OPTIONS = [1500, 3000, 5000, 8000]

interface AccommodationsPageProps {
  searchParams: Promise<{ search?: string; type?: string; maxPrice?: string; amenity?: string }>
}

export default async function AccommodationsPage({ searchParams }: AccommodationsPageProps) {
  const params = await searchParams
  const type = ACCOMMODATION_TYPES.find((t) => t === params.type)
  const maxPrice = params.maxPrice ? Number(params.maxPrice) || undefined : undefined
  const [{ accommodations, total }, amenities] = await Promise.all([
    getPublishedAccommodations({ search: params.search, accommodationType: type, maxPrice, amenityId: params.amenity || undefined, pageSize: 50 }),
    getAmenities(),
  ])
  const filtered = !!(params.search || type || maxPrice || params.amenity)

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100">
              <Hotel className="h-5 w-5 text-sky-600" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">Where to Stay</h1>
          </div>
          <p className="text-base sm:text-lg text-stone-600 mt-2 mb-6">
            {`${total} accommodation${total !== 1 ? "s" : ""} — resorts, inns, lodges, and guesthouses in Naawan`}
          </p>

          <form method="GET" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto] gap-2" aria-label="Filter accommodations">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
              <input name="search" defaultValue={params.search} placeholder="Search accommodations…" aria-label="Search accommodations"
                className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <select name="type" defaultValue={type ?? ""} aria-label="Accommodation type" className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm">
              <option value="">All types</option>
              {ACCOMMODATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select name="maxPrice" defaultValue={maxPrice ? String(maxPrice) : ""} aria-label="Price per night" className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm">
              <option value="">Any price</option>
              {PRICE_OPTIONS.map((p) => <option key={p} value={p}>Up to {formatCurrency(p)}/night</option>)}
            </select>
            <select name="amenity" defaultValue={params.amenity ?? ""} aria-label="Amenity" className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm">
              <option value="">Any amenity</option>
              {amenities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">Filter</button>
              {filtered && <Link href="/accommodations" className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm text-stone-600 hover:bg-stone-50">Clear</Link>}
            </div>
          </form>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {accommodations.length === 0 ? (
          <EmptyState icon={Hotel} title="No accommodations found" description="Try adjusting your search or filters. More places to stay are being added regularly." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {accommodations.map((place) => {
              const rates = place.roomTypes.filter((r) => r.isAvailable).map((r) => r.pricePerNight)
              const from = rates.length ? Math.min(...rates) : null
              return (
                <div key={place.id} className="flex flex-col bg-white rounded-2xl border border-stone-100 overflow-hidden hover:shadow-md hover:border-stone-200 transition-all">
                  <Link href={`/accommodations/${place.slug}`} className="relative block h-44 bg-stone-100">
                    {place.coverImage ? (
                      <Image src={place.coverImage} alt={place.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-sky-50"><Hotel className="h-10 w-10 text-sky-200" /></div>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-bold text-stone-900 text-base leading-tight">{place.name}</h3>
                    <p className="flex items-center gap-1 text-xs text-stone-500 mt-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {[place.accommodationType, place.barangay ? `${place.barangay}, Naawan` : "Naawan"].filter(Boolean).join(" • ")}
                    </p>
                    {place.shortDesc && <p className="text-sm text-stone-600 line-clamp-2 mt-2">{place.shortDesc}</p>}
                    {place.amenities.length > 0 && (
                      <p className="text-xs text-stone-500 mt-2">{place.amenities.slice(0, 4).map((a) => a.name).join(" • ")}</p>
                    )}
                    {from != null && <p className="mt-3 text-sm"><span className="text-stone-500">Starting at </span><span className="font-bold text-stone-900">{formatCurrency(from)}</span><span className="text-stone-500">/night</span></p>}
                    <Link href={`/accommodations/${place.slug}`} className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
                      View Details <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
