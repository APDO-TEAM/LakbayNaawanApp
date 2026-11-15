import type { Metadata } from "next"
import { Heart, MapPin } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getSavedPlaces } from "@/lib/services/tourist-plans.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader, AccountPlaceCard, cardGrid } from "@/components/features/tourist/account-ui"
import { SavePlaceButton } from "@/components/features/tourist/save-place-button"

export const metadata: Metadata = { title: "Saved Places — Tourist Account" }

// Tourist spots the tourist saved (#177 §7)
export default async function SavedPlacesPage() {
  const session = await requireTourist()
  const places = await getSavedPlaces(session.user.id)
  return (
    <div>
      <AccountPageHeader icon={Heart} title="Saved Places" description="Your personally saved tourist spots in Naawan." />
      {places.length === 0 ? (
        <EmptyState icon={Heart} title="No saved places yet" description="Tap the heart on a tourist spot to save it here." />
      ) : (
        <div className={cardGrid}>
          {places.map(({ spot }) => (
            <AccountPlaceCard key={spot.id} href={`/account/spots/${spot.slug}`} name={spot.name} image={spot.coverImage} badge={spot.category?.name} fallbackIcon={MapPin}
              action={<SavePlaceButton spotId={spot.id} spotName={spot.name} saved />}
              lines={[<span key="l" className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{spot.barangay ? `Brgy. ${spot.barangay}, Naawan` : "Naawan, Misamis Oriental"}</span>]} />
          ))}
        </div>
      )}
    </div>
  )
}
