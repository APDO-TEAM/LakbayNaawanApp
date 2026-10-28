import type { Metadata } from "next"
import { ItineraryBuilder } from "./itinerary-builder"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

// The entry page is just the Naawan sunset with the two choices (Revision Report v4 §3) —
// no collage, feature icons, leaves or "Naawan is Home" artwork.
export default function ItineraryPage() {
  return (
    <div className="min-h-screen bg-[#f6f8f4]">
      <ItineraryBuilder entryBackground="/itinerary-sunset.jpg" />
    </div>
  )
}
