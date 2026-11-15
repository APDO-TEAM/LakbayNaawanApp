import type { Metadata } from "next"
import { ItineraryBuilder } from "./itinerary-builder"
import { prisma } from "@/lib/db/prisma"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

// The entry page is just the Naawan sunset with the two choices (Revision Report v4 §3) —
// no collage, feature icons, leaves or "Naawan is Home" artwork.
// "Plan My Itinerary" on a tourist spot's page opens /itinerary?spot=<slug>: the planner starts with
// that spot chosen and Naawan Bus Terminal as the starting point (#164)
export default async function ItineraryPage({ searchParams }: { searchParams: Promise<{ spot?: string }> }) {
  const { spot: slug } = await searchParams
  const initialSpot = slug && slug.length <= 120
    ? await prisma.touristSpot.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true, name: true } })
    : null
  return (
    <div className="min-h-screen bg-[#f6f8f4]">
      <ItineraryBuilder entryBackground="/itinerary-sunset.jpg" initialSpot={initialSpot ?? undefined} />
    </div>
  )
}
