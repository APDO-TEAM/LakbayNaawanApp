import type { Metadata } from "next"
import { MapPin, Star } from "lucide-react"
import { getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader, AccountPlaceCard, AccountSearchBar, cardGrid } from "@/components/features/tourist/account-ui"
import { formatCurrency } from "@/lib/utils/format"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getSavedSpotIds } from "@/lib/services/tourist-plans.service"
import { SavePlaceButton } from "@/components/features/tourist/save-place-button"

export const metadata: Metadata = { title: "Tourist Spots — Tourist Account" }

// The same published tourist spots as the public website (#177 §8)
export default async function AccountSpotsPage({ searchParams }: { searchParams: Promise<{ search?: string; categoryId?: string }> }) {
  const [params, session] = await Promise.all([searchParams, requireTourist()])
  const [{ spots }, categories, saved] = await Promise.all([
    getPublishedSpots({ search: params.search, categoryId: params.categoryId || undefined, sort: "featured", page: 1, pageSize: 500 }),
    getCategories(),
    getSavedSpotIds(session.user.id),
  ])
  return (
    <div>
      <AccountPageHeader icon={MapPin} title="Tourist Spots" description="Explore the approved tourist spots in Naawan." />
      <AccountSearchBar action="/account/spots" placeholder="Search tourist spots…" search={params.search}
        filters={[{ name: "categoryId", label: "Category", value: params.categoryId, options: [{ value: "", label: "All Categories" }, ...categories.map((c) => ({ value: c.id, label: c.name }))] }]} />
      {spots.length === 0 ? (
        <EmptyState icon={MapPin} title="No tourist spots found" description="Try another name or category." />
      ) : (
        <div className={cardGrid}>
          {spots.map((s) => (
            <AccountPlaceCard key={s.id} href={`/account/spots/${s.slug}`} name={s.name} image={s.coverImage} badge={s.category?.name} fallbackIcon={MapPin}
              action={<SavePlaceButton spotId={s.id} spotName={s.name} saved={saved.has(s.id)} />}
              lines={[
                <span key="l" className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{s.barangay ? `Brgy. ${s.barangay}, Naawan` : "Naawan, Misamis Oriental"}</span>,
                <span key="r" className="flex items-center gap-3">
                  {s.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{s.rating.toFixed(1)}</span>}
                  {(s.adultFee ?? s.entryFee) != null && <span>{(s.adultFee ?? s.entryFee) ? `Entrance ${formatCurrency((s.adultFee ?? s.entryFee)!)}` : "Free entrance"}</span>}
                </span>,
              ]} />
          ))}
        </div>
      )}
    </div>
  )
}
