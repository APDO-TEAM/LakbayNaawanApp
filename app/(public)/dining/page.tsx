import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { UtensilsCrossed, MapPin, Share2, Phone, Sun, Sunrise, Moon, Search, ArrowRight, Star, LayoutGrid, List, Utensils, Tag, Coffee } from "lucide-react"
import { getDiningEstablishments, getDiningBarangays } from "@/lib/services/dining.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHero, ResultsBar } from "@/components/shared/page-hero"
import { FilterSelect } from "@/components/shared/filter-select"
import { NamedIcon } from "@/components/shared/named-icon"
import { BroadLeaf, PalmFrond } from "@/components/features/home/decor"
import { cn } from "@/lib/utils"
import type { DiningCategory } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining",
  description:
    "Explore dining establishments in Naawan, Misamis Oriental. Find breakfast spots, lunch places, and dinner restaurants.",
}

export const dynamic = "force-dynamic"

const MEAL_CONFIG: Record<DiningCategory, { label: string; icon: typeof Coffee; badge: string; tone: string }> = {
  BREAKFAST: { label: "Breakfast", icon: Sunrise, badge: "bg-amber-500", tone: "text-amber-500" },
  LUNCH:     { label: "Lunch",     icon: Sun,     badge: "bg-orange-500", tone: "text-orange-500" },
  DINNER:    { label: "Dinner",    icon: Moon,    badge: "bg-violet-500", tone: "text-violet-500" },
}
// Badge color per dining tag (concept)
const TAG_BADGE: Record<string, string> = {
  "Café": "bg-orange-500", "Fast Food": "bg-amber-500", Seafood: "bg-sky-600", "Local Cuisine": "bg-green-600", "Filipino Cuisine": "bg-red-600",
  Halal: "bg-emerald-700", "No-Pork Options": "bg-rose-600", "Vegetarian-Friendly": "bg-lime-600", "Vegan-Friendly": "bg-lime-700",
}
const TAG_TONE: Record<string, string> = {
  "Café": "text-orange-600", "Fast Food": "text-amber-600", Seafood: "text-sky-600", "Local Cuisine": "text-green-600", "Filipino Cuisine": "text-red-600",
  Halal: "text-emerald-700", "No-Pork Options": "text-rose-600", "Vegetarian-Friendly": "text-lime-600", "Vegan-Friendly": "text-lime-700",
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
  const chip = "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors"
  const chipOff = "bg-white text-stone-800 hover:text-emerald-700"

  return (
    <div className="relative min-h-screen bg-[#fbf7f0]">
      <PageHero
        image={heroImage}
        eyebrow="Local Flavors · Good Food · Great Views"
        title="Dining in Naawan"
        subtitle="From local favorites to seaside grills — enjoy the unique flavors of Naawan, Misamis Oriental."
        tagline={["Good Food", "Good Mood"]}
      >
        <div className="flex flex-col lg:flex-row gap-3 max-w-6xl">
          <form method="GET" role="search" aria-label="Search dining" className="relative flex-1">
            {activeMeal && <input type="hidden" name="meal" value={activeMeal} />}
            {params.tagId && <input type="hidden" name="tagId" value={params.tagId} />}
            {maxPrice && <input type="hidden" name="maxPrice" value={maxPrice} />}
            {params.barangay && <input type="hidden" name="barangay" value={params.barangay} />}
            {params.sort && <input type="hidden" name="sort" value={params.sort} />}
            {params.view && <input type="hidden" name="view" value={params.view} />}
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-stone-500" />
            <input name="search" defaultValue={params.search} aria-label="Search dining places" placeholder="Search dining places, food, or cuisine…"
              className="h-12 w-full rounded-full border-0 bg-white pl-12 pr-14 text-sm text-stone-900 shadow-lg placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
            <button type="submit" aria-label="Search" className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-white hover:bg-emerald-800">
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          <FilterSelect param="meal" label="Meal type" value={activeMeal ?? ""} icon={<Utensils className="h-4 w-4 text-stone-700" />} className="lg:w-44"
            options={[{ value: "", label: "Meal Type" }, ...MEALS.map((m) => ({ value: m, label: MEAL_CONFIG[m].label }))]} />
          <FilterSelect param="maxPrice" label="Price range" value={maxPrice ? String(maxPrice) : ""} icon={<Tag className="h-4 w-4 text-emerald-600" />} className="lg:w-48"
            options={[{ value: "", label: "Price Range" }, ...PRICE_OPTIONS.map((p) => ({ value: String(p), label: `Up to ₱${p} / person` }))]} />
          <FilterSelect param="barangay" label="Barangay" value={params.barangay ?? ""} icon={<MapPin className="h-4 w-4 text-stone-700" />} className="lg:w-44"
            options={[{ value: "", label: "Barangay" }, ...barangays.map((b) => ({ value: b, label: b }))]} />
        </div>
      </PageHero>

      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[26rem] bottom-0 overflow-hidden">
        <BroadLeaf className="absolute -left-14 top-40 h-72 w-56 text-amber-900/[0.06] rotate-[25deg]" />
        <PalmFrond flip className="absolute -right-12 top-10 h-80 w-80 text-amber-900/[0.07]" />
        <PalmFrond className="absolute -left-16 bottom-10 h-80 w-80 text-amber-900/[0.06]" />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 space-y-4">
        <nav aria-label="Meal and cuisine filters" className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto pb-1">
          <Link href={href({ meal: undefined, tagId: undefined })} aria-current={!activeMeal && !params.tagId ? "page" : undefined}
            className={cn(chip, !activeMeal && !params.tagId ? "bg-emerald-800 text-white px-5" : chipOff)}>All</Link>
          {MEALS.map((m) => {
            const c = MEAL_CONFIG[m]
            const on = activeMeal === m
            return (
              <Link key={m} href={href({ meal: on ? undefined : m })} aria-current={on ? "page" : undefined}
                className={cn(chip, on ? "bg-emerald-800 text-white" : chipOff)}>
                <c.icon className={cn("h-4 w-4", !on && c.tone)} />{c.label}
              </Link>
            )
          })}
          {tags.map((t) => {
            const on = params.tagId === t.id
            return (
              <Link key={t.id} href={href({ tagId: on ? undefined : t.id })} aria-current={on ? "page" : undefined}
                className={cn(chip, on ? "bg-emerald-800 text-white" : chipOff)}>
                <NamedIcon name={t.icon} className={cn("h-4 w-4", !on && (TAG_TONE[t.name] ?? "text-emerald-600"))} />{t.name}
              </Link>
            )
          })}
        </nav>

        <ResultsBar count={`${total} dining establishment${total !== 1 ? "s" : ""} in Naawan`}>
          <FilterSelect param="sort" label="Sort by" prefix="Sort by:" value={sort === "featured" ? "" : sort} className="h-10 w-56"
            options={(Object.keys(SORTS) as Sort[]).map((k) => ({ value: k === "featured" ? "" : k, label: SORTS[k] }))} />
          <div className="flex gap-1" role="group" aria-label="View">
            {(["grid", "list"] as const).map((v) => (
              <Link key={v} href={href({ view: v === "grid" ? undefined : v })} aria-label={v === "grid" ? "Grid view" : "List view"} aria-current={view === v ? "true" : undefined}
                className={cn("flex h-10 w-10 items-center justify-center rounded-xl shadow-sm", view === v ? "bg-emerald-700 text-white" : "bg-white text-stone-600 hover:text-emerald-700")}>
                {v === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
              </Link>
            ))}
          </div>
        </ResultsBar>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-12">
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
  const tag = place.tags[0]
  const badge = tag?.name ?? (meals[0] ? MEAL_CONFIG[meals[0]].label : null)
  const badgeColor = tag ? TAG_BADGE[tag.name] ?? "bg-emerald-600" : meals[0] ? MEAL_CONFIG[meals[0]].badge : "bg-emerald-600"
  const BadgeIcon = !tag && meals[0] ? MEAL_CONFIG[meals[0]].icon : null
  const hasLinks = place.googleMapsUrl || place.facebookUrl || place.contactPhone
  return (
    <article aria-label={place.name} className={cn("group flex bg-white rounded-2xl overflow-hidden shadow-md shadow-stone-900/5 hover:shadow-lg transition-all", list ? "flex-col sm:flex-row" : "flex-col")}>
      {/* The card body links to the page; the action links stay outside so <a> never nests inside <a>. */}
      <Link href={`/dining/${place.slug}`} className={cn("relative block shrink-0 overflow-hidden bg-stone-100", list ? "aspect-[16/10] sm:aspect-auto sm:w-72" : "aspect-[16/10]")}>
        {place.coverImage ? (
          <Image src={place.coverImage} alt={place.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 33vw, 25vw" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-orange-50"><UtensilsCrossed className="h-10 w-10 text-orange-200" /></div>
        )}
        {badge && (
          <span className={cn("absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-sm", badgeColor)}>
            {BadgeIcon ? <BadgeIcon className="h-3.5 w-3.5" /> : <NamedIcon name={tag?.icon} className="h-3.5 w-3.5" />}{badge}
          </span>
        )}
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
              {place.tags.slice(0, 3).map((t) => <span key={t.id} className="rounded-md border border-stone-200 px-2 py-0.5 text-[11px] font-medium text-stone-600">{t.name}</span>)}
            </div>
          )}
          {place.priceMin != null && place.priceMax != null && (
            <p className="mt-2 text-sm"><span className="font-semibold text-stone-900">₱{place.priceMin} - ₱{place.priceMax}</span> <span className="text-stone-500">per person</span></p>
          )}
          <p className="mt-2 text-sm text-stone-500 line-clamp-2">{place.shortDesc}</p>
        </Link>
        {hasLinks && (
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
            {place.googleMapsUrl && (
              <a href={place.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                <MapPin className="h-3 w-3" />View on Map
              </a>
            )}
            {place.facebookUrl && (
              <a href={place.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50">
                <Share2 className="h-3 w-3" />Facebook Page
              </a>
            )}
            {place.contactPhone && (
              <a href={`tel:${place.contactPhone}`} className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                <Phone className="h-3 w-3" />Call
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
