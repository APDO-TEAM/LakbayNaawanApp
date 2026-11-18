import type { Metadata } from "next"
import { ItineraryBuilder } from "./itinerary-builder"
import { PendingPlanSaver } from "@/components/features/itinerary/pending-plan-saver"
import { prisma } from "@/lib/db/prisma"
import { getTouristSession } from "@/lib/auth/tourist-auth"
import { getOwnPlan } from "@/lib/services/tourist-plans.service"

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
// A signed-in tourist can save the plan to My Plans, and /itinerary?plan=<id> reopens one of theirs (#177)
export default async function ItineraryPage({ searchParams }: { searchParams: Promise<{ spot?: string; plan?: string; start?: string; resume?: string; saved?: string }> }) {
  const [{ spot: slug, plan, start, resume, saved }, session] = await Promise.all([searchParams, getTouristSession()])
  const tourist = !!session
  const resumePlan = tourist && plan ? await getOwnPlan(session!.user.id, plan.slice(0, 40)) : null
  const initialSpot = slug && slug.length <= 120
    ? await prisma.touristSpot.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true, name: true } })
    : null
  // Back from Save Draft → sign in / create account: save the kept plan, then open it (#211)
  if (tourist && resume === "pending") return <div className="min-h-screen bg-[#f6f8f4]"><PendingPlanSaver /></div>
  return (
    <div className="min-h-screen bg-[#f6f8f4]">
      {resumePlan && saved === "1" && (
        <p role="status" className="mx-auto mt-6 max-w-7xl rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Your itinerary is saved to My Plans. You can keep planning, or find it any time in My Plans.
        </p>
      )}
      <ItineraryBuilder entryBackground="/itinerary-sunset.jpg" initialSpot={initialSpot ?? undefined} tourist={tourist} resumePlan={resumePlan ?? undefined}
        startMode={start === "theme" ? "auto" : start === "spots" ? "custom" : undefined} />
    </div>
  )
}
