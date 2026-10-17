import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, MapPin, Search, ArrowRight, LayoutGrid, List, Star } from "lucide-react"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { getPublishedAccommodations, getPublishedAccommodationTypes } from "@/lib/services/accommodations.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { EmptyState } from "@/components/shared/empty-state"
import { AmenityIcon } from "@/components/shared/amenity-icon"
import { StayMap } from "@/components/features/accommodations/stay-map"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Where to Stay",
  description: "Explore accommodations in Naawan, Misamis Oriental — inns, resorts, and guesthouses.",
}

export const dynamic = "force-dynamic"

const PRICE_OPTIONS = [1500, 3000, 5000, 8000]
const SORTS = { relevant: "Most Relevant", price_asc: "Price: Low to High", price_desc: "Price: High to Low", rating: "Top Rated" } as const
type Sort = keyof typeof SORTS

// "₱3,500" rather than "₱3,500.00" on cards and map pins.
const heroSelect = "h-12 rounded-2xl border-0 bg-white px-4 text-sm font-medium text-stone-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
const peso = (n: number) => formatCurrency(n).replace(/\.00$/, "")

type Params = { search?: string; type?: string; maxPrice?: string; amenity?: string; sort?: string; view?: string }

interface AccommodationsPageProps {
  searchParams: Promise<Params>
}

export default async function AccommodationsPage({ searchParams }: AccommodationsPageProps) {
  const params = await searchParams
  const type = ACCOMMODATION_TYPES.find((t) => t === params.type)
  const maxPrice = params.maxPrice ? Number(params.maxPrice) || undefined : undefined
  const sort: Sort = params.sort && params.sort in SORTS ? (params.sort as Sort) : "relevant"
  const view = params.view === "list" ? "list" : "grid"
  const [{ accommodations, total }, amenities, types, featured] = await Promise.all([
    getPublishedAccommodations({ search: params.search, accommodationType: type, maxPrice, amenityId: params.amenity || undefined, pageSize: 50 }),
    getAmenities(),
    getPublishedAccommodationTypes(),
    getPublishedAccommodations({ pageSize: 3 }),
  ])
  const heroImage = featured.accommodations.find((a) => a.coverImage)?.coverImage ?? null
  const filtered = !!(params.search || type || maxPrice || params.amenity)

  const places = accommodations.map((place) => {
    const rates = place.roomTypes.filter((r) => r.isAvailable).map((r) => r.pricePerNight)
    return { ...place, from: rates.length ? Math.min(...rates) : null }
  })
  if (sort === "price_asc") places.sort((a, b) => (a.from ?? Infinity) - (b.from ?? Infinity))
  if (sort === "price_desc") places.sort((a, b) => (b.from ?? -1) - (a.from ?? -1))
  if (sort === "rating") places.sort((a, b) => b.rating - a.rating)
  const pins = places.flatMap((p) => (p.lat != null && p.lng != null ? [{ slug: p.slug, name: p.name, lat: p.lat, lng: p.lng, price: p.from != null ? peso(p.from) : null }] : []))

  // Links keep every other filter; `undefined` drops one.
  const href = (over: Partial<Params>) => {
    const q = new URLSearchParams()
    const merged = { ...params, ...over }
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v)
    const s = q.toString()
    return s ? `/accommodations?${s}` : "/accommodations"
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <PageHero
        image={heroImage}
        eyebrow="Relax · Unwind · Stay a Little Longer"
        title="Where to Stay in Naawan"
        subtitle="Resorts, inns, lodges, and guesthouses for a comfortable and memorable stay in Naawan, Misamis Oriental."
      >
        <form method="GET" role="search" aria-label="Filter accommodations" className="flex flex-col lg:flex-row gap-3 max-w-5xl">
          {type && <input type="hidden" name="type" value={type} />}
          {params.sort && <input type="hidden" name="sort" value={params.sort} />}
          {params.view && <input type="hidden" name="view" value={params.view} />}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
            <input name="search" defaultValue={params.search} placeholder="Search accommodations, resorts, or inns…" aria-label="Search accommodations"
              className="h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-14 text-sm text-stone-900 shadow-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <button type="submit" aria-label="Filter" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700">
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <select name="maxPrice" defaultValue={maxPrice ? String(maxPrice) : ""} aria-label="Price per night" className={heroSelect}>
            <option value="">Any price</option>
            {PRICE_OPTIONS.map((p) => <option key={p} value={p}>Up to {peso(p)}/night</option>)}
          </select>
          <select name="amenity" defaultValue={params.amenity ?? ""} aria-label="Amenity" className={heroSelect}>
            <option value="">Any amenity</option>
            {amenities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </form>
      </PageHero>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-5 space-y-4">
        <nav aria-label="Accommodation types" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto pb-1">
          {[{ label: "All types", value: undefined as string | undefined }, ...types.map((t) => ({ label: t, value: t }))].map((c) => {
            const active = (c.value ?? null) === (type ?? null)
            return (
              <Link key={c.label} href={href({ type: c.value })} aria-current={active ? "page" : undefined}
                className={cn("shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  active ? "bg-emerald-700 text-white shadow-sm" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
                {c.value && <Hotel className="h-3.5 w-3.5" />}{c.label}
              </Link>
            )
          })}
          {filtered && <Link href="/accommodations" className="shrink-0 rounded-full px-3 py-2 text-sm text-stone-500 hover:text-stone-800 sm:ml-auto">Clear filters</Link>}
        </nav>

        <ResultsBar count={`${total} accommodation${total !== 1 ? "s" : ""} in Naawan`}>
          <span className="text-sm text-stone-500">Sort by</span>
          <div className="flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-white p-1" role="group" aria-label="Sort by">
            {(Object.keys(SORTS) as Sort[]).map((k) => (
              <Link key={k} href={href({ sort: k === "relevant" ? undefined : k })} aria-current={sort === k ? "true" : undefined}
                className={cn("rounded-lg px-2.5 py-1 text-xs font-medium", sort === k ? "bg-emerald-50 text-emerald-800" : "text-stone-600 hover:bg-stone-50")}>
                {SORTS[k]}
              </Link>
            ))}
          </div>
          <div className="flex rounded-xl border border-stone-200 bg-white p-1" role="group" aria-label="View">
            <Link href={href({ view: undefined })} aria-current={view === "grid" ? "true" : undefined}
              className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-semibold", view === "grid" ? "bg-emerald-700 text-white" : "text-stone-600")}>
              <LayoutGrid className="h-4 w-4" />Grid
            </Link>
            <Link href={href({ view: "list" })} aria-current={view === "list" ? "true" : undefined}
              className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-semibold", view === "list" ? "bg-emerald-700 text-white" : "text-stone-600")}>
              <List className="h-4 w-4" />List
            </Link>
          </div>
        </ResultsBar>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
        {places.length === 0 ? (
          <EmptyState icon={Hotel} title="No accommodations found" description="Try adjusting your search or filters. More places to stay are being added regularly." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
            <div className={view === "list" ? "space-y-4" : "grid grid-cols-1 sm:grid-cols-2 gap-5"}>
              {places.map((place) => (
                <article key={place.id} aria-label={place.name}
                  className={cn("flex bg-white rounded-2xl border border-stone-100 overflow-hidden shadow-sm hover:shadow-md transition-all", view === "list" ? "flex-col sm:flex-row" : "flex-col")}>
                  <Link href={`/accommodations/${place.slug}`} className={cn("relative block bg-stone-100 shrink-0", view === "list" ? "h-44 sm:h-auto sm:w-64" : "h-44")}>
                    {place.coverImage ? (
                      <Image src={place.coverImage} alt={place.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-emerald-50"><Hotel className="h-10 w-10 text-emerald-200" /></div>
                    )}
                    {place.accommodationType && (
                      <span className="absolute bottom-0 left-3 rounded-t-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800">{place.accommodationType}</span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-bold text-stone-900 text-base leading-tight">
                      <Link href={`/accommodations/${place.slug}`} className="hover:text-emerald-700">{place.name}</Link>
                    </h3>
                    <div className="mt-1.5 flex items-center gap-3 text-sm">
                      <span className="flex items-center gap-1 text-stone-500"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="font-semibold text-amber-600">{place.rating.toFixed(1)}</span>({place.reviewCount})</span>
                      <span className="flex min-w-0 items-center gap-1 text-emerald-700"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{place.barangay ? `${place.barangay}, Naawan` : "Naawan"}</span></span>
                    </div>
                    {place.shortDesc && <p className="text-sm text-stone-600 line-clamp-2 mt-2">{place.shortDesc}</p>}
                    {place.amenities.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone-600">
                        {place.amenities.slice(0, 4).map((a) => (
                          <li key={a.id} className="flex items-center gap-1"><AmenityIcon icon={a.icon} className="h-3.5 w-3.5 text-stone-500" />{a.name}</li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-auto pt-3">
                      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-stone-100 pt-3">
                        <div>
                          {place.from != null ? (
                            <>
                              <p className="text-xs text-stone-500">Rooms start at</p>
                              <p className="text-lg font-bold text-emerald-700 leading-tight whitespace-nowrap">{peso(place.from)} <span className="text-xs font-medium text-emerald-700">/ night</span></p>
                            </>
                          ) : (
                            <p className="text-xs text-stone-400">Contact for rates</p>
                          )}
                        </div>
                        <Link href={`/accommodations/${place.slug}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-700">
                          View Details <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {pins.length > 0 && (
              <div className="hidden lg:block sticky top-24 h-[calc(100vh-8rem)] min-h-[28rem]">
                <StayMap pins={pins} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
