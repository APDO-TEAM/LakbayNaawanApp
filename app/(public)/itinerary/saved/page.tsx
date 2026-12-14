import type { Metadata } from "next"
import { BackButton } from "@/components/shared/back-button"
import { SavedItineraries } from "./saved-itineraries"

export const metadata: Metadata = { title: "My Saved Itineraries", robots: { index: false } }

// No accounts (#241): the itineraries this browser saved; ?keys=… is a recovery link from another device
export default async function SavedItinerariesPage({ searchParams }: { searchParams: Promise<{ keys?: string }> }) {
  const { keys } = await searchParams
  const importKeys = (keys ?? "").split(".").filter((k) => /^[a-z0-9]{10,40}$/i.test(k)).slice(0, 50)
  return (
    <div className="min-h-screen bg-[#f6f8f4] px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-5">
        <BackButton href="/itinerary" label="Itinerary" />
        <div>
          <h1 className="text-3xl font-bold text-stone-900">My Saved Itineraries</h1>
          <p className="text-stone-600">Itineraries you saved on this device. No account needed.</p>
        </div>
        <SavedItineraries importKeys={importKeys} />
      </div>
    </div>
  )
}
