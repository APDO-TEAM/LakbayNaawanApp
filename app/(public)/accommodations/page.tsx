import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Hotel, MapPin, Search, ArrowRight, LayoutGrid, List, Map as MapIcon, Star, Wallet, Building2, Home, Tent, BedDouble, Castle, Waves, type LucideIcon } from "lucide-react"
import { getPublishedAccommodations, getPublishedAccommodationTypes } from "@/lib/services/accommodations.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { EmptyState } from "@/components/shared/empty-state"
import { AmenityIcon } from "@/components/shared/amenity-icon"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { StayMap } from "@/components/features/accommodations/stay-map"
import { PalmFrond, BroadLeaf } from "@/components/features/home/decor"
import { SortSelect } from "./sort-select"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Where to Stay",
  description: "Explore accommodations in Naawan, Misamis Oriental — inns, resorts, and guesthouses.",
}

export const dynamic = "force-dynamic"

const PRICE_OPTIONS = [1500, 3000, 5000, 8000]
const BUDGET_FRIENDLY = 1500
const SORTS = { relevant: "Featured", price_asc: "Price: Low to High", price_desc: "Price: High to Low", rating: "Top Rated" } as const
type Sort = keyof typeof SORTS

// A colored badge and icon per accommodation type (Revision Report v2 §9.3 concept)
const TYPE_STYLE: Record<string, { icon: LucideIcon; badge: string }> = {
  Resort: { icon: Building2, badge: "bg-blue-600" },
  "Beach Resort": { icon: Waves, badge: "bg-sky-600" },
  Hotel: { icon: Castle, badge: "bg-indigo-600" },
  Inn: { icon: Home, badge: "bg-amber-600" },
  Lodge: { icon: Home, badge: "bg-green-600" },
  Guesthouse: { icon: Home, badge: "bg-orange-600" },
  "Pension House": { icon: BedDouble, badge: "bg-teal-600" },
  Homestay: { icon: Home, badge: "bg-rose-600" },
  "Transient House": { icon: Tent, badge: "bg-purple-600" },
}
const typeStyle = (t: string | null) => (t && TYPE_STYLE[t]) || { icon: Hotel, badge: "bg-emerald-600" }

type Params = { search?: string; type?: string; maxPrice?: string; amenity?: string; sort?: string; view?: string }

interface AccommodationsPageProps {
  searchParams: Promise<Params>
}

export default async function AccommodationsPage({ searchParams }: AccommodationsPageProps) {
  const params = await searchParams
  const type = ACCOMMODATION_TYPES.find((t) => t === params.type)
  const maxPrice = params.maxPrice ? Number(params.maxPrice) || undefined : undefined
  const sort: Sort = params.sort && params.sort in SORTS ? (params.sort as Sort) : "relevant"
  const view = params.view === "list" ? "list" : params.view === "map" ? "map" : "grid"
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
  const pins = places.flatMap((p) => (p.lat != null && p.lng != null ? [{ slug: p.slug, name: p.name, lat: p.lat, lng: p.lng, price: p.from != null ? formatCurrency(p.from).replace(/\.00$/, "") : null }] : []))

  // Links keep every other filter; `undefined` drops one.
  const href = (over: Partial<Params>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, ...over })) if (v) q.set(k, v)
    return q.size ? `/accommodations?${q}` : "/accommodations"
  }
  const chip = "shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors shadow-sm"
  const chipOff = "bg-white text-stone-800 hover:text-emerald-700"
  const chipOn = "bg-emerald-800 text-white"

  return (
    <div className="relative min-h-screen bg-[#fbf7f0]">
      <PageHero
        image={heroImage}
        eyebrow="Relax · Unwind · Stay a Little Longer"
        title="Where to Stay in Naawan"
        subtitle="Resorts, inns, lodges, and guesthouses for a comfortable and memorable stay in Naawan, Misamis Oriental."
        tagline={["Naawan", "is Home"]}
      >
        <form method="GET" role="search" aria-label="Filter accommodations" className="max-w-3xl">
          {type && <input type="hidden" name="type" value={type} />}
          {maxPrice && <input type="hidden" name="maxPrice" value={maxPrice} />}
          {params.amenity && <input type="hidden" name="amenity" value={params.amenity} />}
          {params.sort && <input type="hidden" name="sort" value={params.sort} />}
          {params.view && <input type="hidden" name="view" value={params.view} />}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500 pointer-events-none" />
            <input name="search" defaultValue={params.search} placeholder="Search accommodations, resorts, or inns…" aria-label="Search accommodations"
              className="h-12 w-full rounded-full border-0 bg-white pl-11 pr-14 text-sm text-stone-900 shadow-lg placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <button type="submit" aria-label="Filter" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-white hover:bg-emerald-800">
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </PageHero>

      {/* Cream background with faint leaves, as in the concept */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[22rem] bottom-0 overflow-hidden">
        <BroadLeaf className="absolute -left-14 top-40 h-72 w-56 text-amber-900/[0.06] rotate-[25deg]" />
        <PalmFrond flip className="absolute -right-12 top-10 h-80 w-80 text-amber-900/[0.07]" />
        <PalmFrond className="absolute -left-16 bottom-10 h-80 w-80 text-amber-900/[0.06]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-5 space-y-5">
        <nav aria-label="Accommodation types" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto py-1">
          <Link href={href({ type: undefined })} aria-current={!type ? "page" : undefined} className={cn(chip, !type ? chipOn : chipOff)}>All types</Link>
          {types.map((t) => {
            const on = type === t
            const { icon: Icon } = typeStyle(t)
            return (
              <Link key={t} href={href({ type: on ? undefined : t })} aria-current={on ? "page" : undefined} className={cn(chip, on ? chipOn : chipOff)}>
                <Icon className={cn("h-4 w-4", !on && "text-indigo-600")} />{t}
              </Link>
            )
          })}
          <Link href={href({ maxPrice: maxPrice === BUDGET_FRIENDLY ? undefined : String(BUDGET_FRIENDLY) })} aria-current={maxPrice === BUDGET_FRIENDLY ? "page" : undefined}
            className={cn(chip, maxPrice === BUDGET_FRIENDLY ? chipOn : chipOff)}>
            <Wallet className={cn("h-4 w-4", maxPrice !== BUDGET_FRIENDLY && "text-emerald-600")} />Budget Friendly
          </Link>
          {amenities.map((a) => {
            const on = params.amenity === a.id
            return (
              <Link key={a.id} href={href({ amenity: on ? undefined : a.id })} aria-current={on ? "page" : undefined} className={cn(chip, on ? chipOn : chipOff)}>
                <AmenityIcon icon={a.icon} className={cn("h-4 w-4", !on && "text-rose-500")} />{a.name}
              </Link>
            )
          })}
        </nav>

        <ResultsBar count={`${total} accommodation${total !== 1 ? "s" : ""} in Naawan`}>
          {filtered && <Link href="/accommodations" className="text-sm text-stone-500 hover:text-stone-800">Clear filters</Link>}
          <SortSelect name="maxPrice" label="Price" value={maxPrice ? String(maxPrice) : ""} options={[{ value: "", label: "Any price" }, ...PRICE_OPTIONS.map((p) => ({ value: String(p), label: `Up to ${formatCurrency(p).replace(/\.00$/, "")}/night` }))]} />
          <SortSelect name="sort" label="Sort by" value={sort === "relevant" ? "" : sort} options={(Object.keys(SORTS) as Sort[]).map((k) => ({ value: k === "relevant" ? "" : k, label: SORTS[k] }))} />
          <div className="flex gap-1" role="group" aria-label="View">
            {([["grid", LayoutGrid, "Grid view"], ["list", List, "List view"], ["map", MapIcon, "Map view"]] as const).map(([v, Icon, label]) => (
              <Link key={v} href={href({ view: v === "grid" ? undefined : v })} aria-label={label} aria-current={view === v ? "true" : undefined}
                className={cn("flex h-10 w-10 items-center justify-center rounded-xl", view === v ? "bg-emerald-700 text-white shadow-sm" : "bg-white text-stone-600 shadow-sm hover:text-emerald-700")}>
                <Icon className="h-5 w-5" />
              </Link>
            ))}
          </div>
        </ResultsBar>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
        {places.length === 0 ? (
          <EmptyState icon={Hotel} title="No accommodations found" description="Try adjusting your search or filters. More places to stay are being added regularly." />
        ) : (
          <div className={view === "map" ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start" : undefined}>
            <div className={view === "list" ? "space-y-4" : view === "map" ? "grid grid-cols-1 sm:grid-cols-2 gap-5" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"}>
              {places.map((place) => {
                const { icon: TypeIcon, badge } = typeStyle(place.accommodationType)
                const list = view === "list"
                return (
                  <article key={place.id} aria-label={place.name}
                    className={cn("group flex bg-white rounded-2xl overflow-hidden shadow-md shadow-stone-900/5 hover:shadow-lg transition-all", list ? "flex-col sm:flex-row" : "flex-col")}>
                    <Link href={`/accommodations/${place.slug}`} className={cn("relative block bg-stone-100 shrink-0 overflow-hidden", list ? "aspect-[16/10] sm:aspect-auto sm:w-72" : "aspect-[16/10]")}>
                      {place.coverImage ? (
                        <Image src={place.coverImage} alt={place.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 33vw, 25vw" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-emerald-50"><Hotel className="h-10 w-10 text-emerald-200" /></div>
                      )}
                      {place.accommodationType && (
                        <span className={cn("absolute top-3 left-3 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-sm", badge)}>
                          <TypeIcon className="h-3.5 w-3.5" />{place.accommodationType}
                        </span>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-bold text-stone-900 text-lg leading-tight">
                        <Link href={`/accommodations/${place.slug}`} className="hover:text-emerald-700">{place.name}</Link>
                      </h3>
                      <div className="mt-1.5 flex items-center gap-3 text-sm text-stone-500">
                        <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="font-semibold text-amber-600">{place.rating.toFixed(1)}</span>({place.reviewCount})</span>
                        <span className="flex min-w-0 items-center gap-1"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{place.barangay ? `${place.barangay}, Naawan` : "Naawan"}</span></span>
                      </div>
                      {place.shortDesc && <p className="mt-2 text-sm text-stone-600 line-clamp-3">{place.shortDesc}</p>}
                      {place.amenities.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                          {place.amenities.slice(0, 3).map((a) => (
                            <li key={a.id} className="flex items-center gap-1 rounded-full border border-stone-200 px-2.5 py-1 text-[11px] text-stone-700">
                              <AmenityIcon icon={a.icon} className="h-3.5 w-3.5 text-indigo-600" />{a.name}
                            </li>
                          ))}
                          {place.amenities.length > 3 && <li className="rounded-full border border-stone-200 px-2.5 py-1 text-[11px] text-stone-600">+{place.amenities.length - 3}</li>}
                        </ul>
                      )}
                      <div className="mt-auto pt-3">
                        <p className="text-stone-900">
                          {place.from != null ? <><span className="text-lg font-bold">{formatCurrency(place.from)}</span> <span className="text-sm text-stone-500">/ night</span></> : <span className="text-sm text-stone-400">Contact for rates</span>}
                        </p>
                        <Link href={`/accommodations/${place.slug}`}
                          className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-100 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors">
                          View Details <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
            {view === "map" && pins.length > 0 && (
              <div className="sticky top-24 h-[calc(100vh-8rem)] min-h-[28rem]">
                <StayMap pins={pins} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
