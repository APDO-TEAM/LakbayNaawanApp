import type { Metadata } from "next"
import { MapPin, Star, UtensilsCrossed } from "lucide-react"
import { getDiningEstablishments } from "@/lib/services/dining.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader, AccountPlaceCard, AccountSearchBar, cardGrid } from "@/components/features/tourist/account-ui"

export const metadata: Metadata = { title: "Dining — Tourist Account" }

const MEALS = { BREAKFAST: "Breakfast", LUNCH: "Lunch", DINNER: "Dinner" } as const

// The same dining establishments as the public website (#177 §8)
export default async function AccountDiningPage({ searchParams }: { searchParams: Promise<{ search?: string; meal?: string }> }) {
  const params = await searchParams
  const meal = params.meal && params.meal in MEALS ? (params.meal as keyof typeof MEALS) : undefined
  const { establishments } = await getDiningEstablishments({ availability: "AVAILABLE", search: params.search, meal, pageSize: 200 })
  return (
    <div>
      <AccountPageHeader icon={UtensilsCrossed} title="Dining Establishments" description="Discover places to eat and enjoy local flavors in Naawan." />
      <AccountSearchBar action="/account/dining" placeholder="Search dining establishments…" search={params.search}
        filters={[{ name: "meal", label: "Meal type", value: meal, options: [{ value: "", label: "All Meal Types" }, ...Object.entries(MEALS).map(([v, l]) => ({ value: v, label: l }))] }]} />
      {establishments.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="No dining places found" description="Try another name or meal type." />
      ) : (
        <div className={cardGrid}>
          {establishments.map((d) => (
            <AccountPlaceCard key={d.id} href={`/account/dining/${d.slug}`} name={d.name} image={d.coverImage} badge={d.tags[0]?.name} fallbackIcon={UtensilsCrossed}
              lines={[
                <span key="l" className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{d.barangay ? `Brgy. ${d.barangay}, Naawan` : "Naawan"}</span>,
                <span key="r" className="flex items-center gap-3">
                  {d.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{d.rating.toFixed(1)}</span>}
                  {d.priceMin != null && <span>₱{d.priceMin}{d.priceMax ? `–₱${d.priceMax}` : "+"} / person</span>}
                </span>,
              ]} />
          ))}
        </div>
      )}
    </div>
  )
}
