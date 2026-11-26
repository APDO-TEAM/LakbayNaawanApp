import { refreshSnapshot } from "@/lib/services/plan-refresh.service"
import type { Metadata } from "next"
import { ItineraryBuilder } from "./itinerary-builder"
import { prisma } from "@/lib/db/prisma"
import { getSharedItinerary, getVisitorPlan } from "@/lib/services/visitor-plans.service"

export const metadata: Metadata = {
  title: "Plan Your Itinerary",
  description:
    "Build your personalized Naawan travel itinerary with day-by-day stops, cost estimates, and route preview.",
}

export const dynamic = "force-dynamic"

// The entry page is just the Naawan sunset with Plan My Itinerary (Revision Report v4 §3).
// "Plan My Itinerary" on a tourist spot's page opens /itinerary?spot=<slug>: the planner starts with
// that spot chosen and Naawan Bus Terminal as the starting point (#164).
// No accounts (#241): /itinerary?saved=<key> reopens a saved itinerary by its private key.
export default async function ItineraryPage({ searchParams }: { searchParams: Promise<{ spot?: string; start?: string; saved?: string; use?: string; plan?: string }> }) {
  const { spot: slug, start, saved, use, plan } = await searchParams
  // #334: saved and shared plans open recalculated with the latest fares, fees and travel instructions
  const savedRow = saved && saved.length <= 40 ? await getVisitorPlan(saved) : null
  const savedPlan = savedRow ? { ...savedRow, snapshot: await refreshSnapshot(savedRow.snapshot) } : null
  // Use This Itinerary (#242): another visitor's shared plan as a new draft
  const sharedRow = use && use.length <= 40 ? await getSharedItinerary(use) : null
  const shared = sharedRow ? { ...sharedRow, snapshot: await refreshSnapshot(sharedRow.snapshot) } : null
  const initialSpot = slug && slug.length <= 120
    ? await prisma.touristSpot.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true, name: true } })
    : null
  return (
    <div className="min-h-screen bg-[#f6f8f4]">
      {((saved && !savedPlan) || (use && !shared)) && (
        <p role="alert" className="mx-auto mt-6 max-w-7xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          That saved itinerary couldn&apos;t be found. It may have been removed.
        </p>
      )}
      <ItineraryBuilder initialSpot={initialSpot ?? undefined}
        savedPlan={savedPlan ? { key: savedPlan.key, name: savedPlan.name, snapshot: savedPlan.snapshot } : undefined}
        usePlan={shared ? { key: shared.shareToken, name: shared.name, snapshot: shared.snapshot } : undefined}
        startMode={start === "theme" ? "auto" : start === "spots" ? "custom" : undefined}
        // Plan My Itinerary on the homepage opens the three options here (#244 §3)
        openPlanner={plan === "open" && !savedPlan && !shared} />
    </div>
  )
}
