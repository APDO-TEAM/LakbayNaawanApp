import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { UtensilsCrossed, MapPin, Share2, Phone, Sun, Coffee, Moon, Search, ArrowRight, Star, Wallet, LayoutGrid, List, Clock } from "lucide-react"
import { getDiningEstablishments, getDiningBarangays } from "@/lib/services/dining.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { cn } from "@/lib/utils"
import type { DiningCategory } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining",
  description:
    "Explore dining establishments in Naawan, Misamis Oriental. Find breakfast spots, lunch places, and dinner restaurants.",
}

export const dynamic = "force-dynamic"

const MEAL_CONFIG: Record<DiningCategory, { label: string; icon: typeof Coffee; badge: string }> = {
  BREAKFAST: { label: "Breakfast", icon: Coffee, badge: "bg-amber-500" },
  LUNCH:     { label: "Lunch",     icon: Sun,    badge: "bg-orange-500" },
  DINNER:    { label: "Dinner",    icon: Moon,   badge: "bg-violet-500" },
}
const MEALS = ["BREAKFAST", "LUNCH", "DINNER"] as const
const PRICE_OPTIONS = [150, 300, 600]
const SORTS = { featured: "Featured", rating: "Top Rated", price: "Price: Low to High" } as const
type Sort = keyof typeof SORTS

type Params = { meal?: string; search?: string; tagId?: string; maxPrice?: string; barangay?: string; sort?: string; view?: string }

interface DiningPageProps {
  searchParams: Promise<Params>
}

type DiningItem = Awaited<ReturnType<typeof getDiningEstablishments>>["establishments"][number]

const heroSelect = "h-12 rounded-2xl border-0 bg-white px-4 text-sm font-medium text-stone-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"

export default async function DiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const activeMeal = MEALS.find((m) => m === params.meal)
  const maxPrice = params.maxPrice ? Number(params.maxPrice) || undefined : undefined
  const sort: Sort = params.sort && params.sort in SORTS ? (params.sort as Sort) : "featured"
  const view = params.view === "list" ? "list" : "grid"

  const [{ establishments, total }, tags, barangays, featured] = await Promise.all([
    getDiningEstablishments({
      availability: "AVAILABLE",
      meal: activeMeal,
      tagId: params.tagId,
      search: params.search,
      maxPrice,
      barangay: params.barangay || undefined,
      pageSize: 50,
    }),
    getDiningTags(),
    getDiningBarangays(),
    getDiningEstablishments({ availability: "AVAILABLE", pageSize: 3 }),
  ])
  const heroImage = featured.establishments.find((d) => d.coverImage)?.coverImage ?? null

  const places = [...establishments]
  if (sort === "rating") places.sort((a, b) => b.rating - a.rating)
  if (sort === "price") places.sort((a, b) => (a.priceMin ?? Infinity) - (b.priceMin ?? Infinity))

  // Links keep every other filter; `undefined` drops one.
  const href = (over: Partial<Params>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, ...over })) if (v) q.set(k, v)
    return q.size ? `/dining?${q}` : "/dining"
  }
  const chip = "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
  const chipOff = "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300"

  return (
    <div className="min-h-screen bg-stone-50">
      <PageHero
        image={heroImage}
        eyebrow="Local Flavors · Good Food · Great Views"
        title="Dining in Naawan"
        subtitle="From local favorites to seaside grills — enjoy the unique flavors of Naawan, Misamis Oriental."
      >
        <form method="GET" role="search" aria-label="Search dining" className="flex flex-col lg:flex-row gap-3 max-w-5xl">
          {activeMeal && <input type="hidden" name="meal" value={activeMeal} />}
          {params.tagId && <input type="hidden" name="tagId" value={params.tagId} />}
          {params.sort && <input type="hidden" name="sort" value={params.sort} />}
          {params.view && <input type="hidden" name="view" value={params.view} />}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
            <input name="search" defaultValue={params.search} aria-label="Search dining places" placeholder="Search dining places, food, or cuisine…"
              className="h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-14 text-sm text-stone-900 shadow-sm placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <button type="submit" aria-label="Search" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white hover:bg-emerald-700">
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <select name="maxPrice" defaultValue={maxPrice ? String(maxPrice) : ""} aria-label="Price range" className={heroSelect}>
            <option value="">Any price</option>
            {PRICE_OPTIONS.map((p) => <option key={p} value={p}>Up to ₱{p} per person</option>)}
          </select>
          <select name="barangay" defaultValue={params.barangay ?? ""} aria-label="Barangay" className={heroSelect}>
            <option value="">Any barangay</option>
            {barangays.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </form>
      </PageHero>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        <nav aria-label="Meal and cuisine filters" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto pb-1">
          <Link href={href({ meal: undefined, tagId: undefined })} aria-current={!activeMeal && !params.tagId ? "page" : undefined}
            className={cn(chip, !activeMeal && !params.tagId ? "bg-emerald-700 text-white shadow-sm" : chipOff)}>All</Link>
          {MEALS.map((m) => {
            const c = MEAL_CONFIG[m]
            const on = activeMeal === m
            return (
              <Link key={m} href={href({ meal: on ? undefined : m })} aria-current={on ? "page" : undefined}
                className={cn(chip, on ? "bg-emerald-700 text-white shadow-sm" : chipOff)}>
                <c.icon className="h-4 w-4" />{c.label}
              </Link>
            )
          })}
          <span className="mx-1 h-6 w-px shrink-0 bg-stone-200" aria-hidden />
          {tags.map((t) => {
            const on = params.tagId === t.id
            return (
              <Link key={t.id} href={href({ tagId: on ? undefined : t.id })} aria-current={on ? "page" : undefined}
                className={cn(chip, on ? "bg-emerald-700 text-white shadow-sm" : chipOff)}>{t.name}</Link>
            )
          })}
        </nav>

        <ResultsBar count={`${total} dining establishment${total !== 1 ? "s" : ""} in Naawan`}>
          <div className="flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-white p-1" role="group" aria-label="Sort by">
            {(Object.keys(SORTS) as Sort[]).map((k) => (
              <Link key={k} href={href({ sort: k === "featured" ? undefined : k })} aria-current={sort === k ? "true" : undefined}
                className={cn("rounded-lg px-2.5 py-1 text-xs font-medium", sort === k ? "bg-emerald-50 text-emerald-800" : "text-stone-600 hover:bg-stone-50")}>
                {SORTS[k]}
              </Link>
            ))}
          </div>
          <div className="flex rounded-xl border border-stone-200 bg-white p-1" role="group" aria-label="View">
            {(["grid", "list"] as const).map((v) => (
              <Link key={v} href={href({ view: v === "grid" ? undefined : v })} aria-label={v === "grid" ? "Grid view" : "List view"} aria-current={view === v ? "true" : undefined}
                className={cn("flex h-8 w-8 items-center justify-center rounded-lg", view === v ? "bg-emerald-700 text-white" : "text-stone-500 hover:bg-stone-50")}>
                {v === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
              </Link>
            ))}
          </div>
        </ResultsBar>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-12">
        {places.length === 0 ? (
          <EmptyState icon={UtensilsCrossed} title="No dining places found" description="Try adjusting your search or filter. More establishments are being added regularly." />
        ) : (
          <div className={view === "list" ? "space-y-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"}>
            {places.map((place) => <DiningCard key={place.id} place={place} list={view === "list"} />)}
          </div>
        )}
        <p className="mt-6 text-center text-xs text-stone-400">Prices shown are estimates per person.</p>
      </div>
    </div>
  )
}

function DiningCard({ place, list }: { place: DiningItem; list: boolean }) {
  const meals = place.recommendedMeals as DiningCategory[]
  const badge = place.tags[0]?.name ?? (meals[0] ? MEAL_CONFIG[meals[0]].label : null)
  const badgeColor = meals[0] ? MEAL_CONFIG[meals[0]].badge : "bg-emerald-600"
  const hasLinks = place.googleMapsUrl || place.facebookUrl || place.contactPhone
  return (
    <article aria-label={place.name} className={cn("group flex bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-all", list ? "flex-col sm:flex-row" : "flex-col")}>
      {/* The card body links to the page; the action links stay outside so <a> never nests inside <a>. */}
      <Link href={`/dining/${place.slug}`} className={cn("relative block shrink-0 overflow-hidden bg-stone-100", list ? "aspect-[16/10] sm:aspect-auto sm:w-72" : "aspect-[16/10]")}>
        {place.coverImage ? (
          <Image src={place.coverImage} alt={place.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 33vw, 25vw" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-orange-50"><UtensilsCrossed className="h-10 w-10 text-orange-200" /></div>
        )}
        {badge && <span className={cn("absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm", badgeColor)}>{badge}</span>}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <Link href={`/dining/${place.slug}`} className="block">
          <h3 className="font-bold text-stone-900 text-base leading-tight group-hover:text-emerald-700">{place.name}</h3>
          <div className="mt-1.5 flex items-center gap-3 text-sm text-stone-500">
            <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="font-semibold text-amber-600">{place.rating.toFixed(1)}</span>({place.reviewCount})</span>
            <span className="flex min-w-0 items-center gap-1"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{place.barangay || place.address || "Naawan"}</span></span>
          </div>
          {place.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {place.tags.slice(0, 3).map((t) => <span key={t.id} className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">{t.name}</span>)}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
            {place.priceMin != null && place.priceMax != null && (
              <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5 text-stone-400" /><span className="font-semibold text-stone-800">₱{place.priceMin} – ₱{place.priceMax}</span> per person</span>
            )}
            {meals.length > 0 && <span>{meals.map((m) => MEAL_CONFIG[m].label).join(" · ")}</span>}
            {place.openingTime && place.closingTime && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-stone-400" />{place.openingTime} – {place.closingTime}</span>}
          </div>
          <p className="mt-2 text-sm text-stone-500 line-clamp-2">{place.shortDesc}</p>
        </Link>
        {hasLinks && (
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
            {place.googleMapsUrl && (
              <a href={place.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                <MapPin className="h-3 w-3" />View on Map
              </a>
            )}
            {place.facebookUrl && (
              <a href={place.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100">
                <Share2 className="h-3 w-3" />Facebook Page
              </a>
            )}
            {place.contactPhone && (
              <a href={`tel:${place.contactPhone}`} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                <Phone className="h-3 w-3" />Call
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
