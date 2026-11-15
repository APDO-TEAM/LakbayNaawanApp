import type { Metadata } from "next"
import { Hotel, MapPin, Star } from "lucide-react"
import { getPublishedAccommodations, getPublishedAccommodationTypes } from "@/lib/services/accommodations.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader, AccountPlaceCard, AccountSearchBar, cardGrid } from "@/components/features/tourist/account-ui"
import { formatCurrency } from "@/lib/utils/format"

export const metadata: Metadata = { title: "Accommodations — Tourist Account" }

// The same published accommodations as the public website (#177 §8)
export default async function AccountAccommodationsPage({ searchParams }: { searchParams: Promise<{ search?: string; type?: string }> }) {
  const params = await searchParams
  const [{ accommodations }, types] = await Promise.all([
    getPublishedAccommodations({ search: params.search, accommodationType: params.type || undefined, pageSize: 200 }),
    getPublishedAccommodationTypes(),
  ])
  return (
    <div>
      <AccountPageHeader icon={Hotel} title="Accommodations" description="Find comfortable places to stay in Naawan." />
      <AccountSearchBar action="/account/accommodations" placeholder="Search accommodations…" search={params.search}
        filters={[{ name: "type", label: "Accommodation type", value: params.type, options: [{ value: "", label: "All Types" }, ...types.map((t) => ({ value: t, label: t }))] }]} />
      {accommodations.length === 0 ? (
        <EmptyState icon={Hotel} title="No accommodations found" description="Try another name or type." />
      ) : (
        <div className={cardGrid}>
          {accommodations.map((a) => {
            const rates = a.roomTypes.filter((r) => r.isAvailable).map((r) => r.pricePerNight)
            return (
              <AccountPlaceCard key={a.id} href={`/account/accommodations/${a.slug}`} name={a.name} image={a.coverImage} badge={a.accommodationType} fallbackIcon={Hotel}
                lines={[
                  <span key="l" className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{a.barangay ? `Brgy. ${a.barangay}, Naawan` : "Naawan"}</span>,
                  <span key="r" className="flex items-center gap-3">
                    {a.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{a.rating.toFixed(1)}</span>}
                    {rates.length > 0 && <span className="font-semibold text-emerald-700">From {formatCurrency(Math.min(...rates)).replace(/\.00$/, "")} / night</span>}
                  </span>,
                ]} />
            )
          })}
        </div>
      )}
    </div>
  )
}
