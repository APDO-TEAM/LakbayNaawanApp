import type { Metadata } from "next"
import { History } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getTravelHistory } from "@/lib/services/tourist-plans.service"
import { EmptyState } from "@/components/shared/empty-state"
import { AccountPageHeader } from "@/components/features/tourist/account-ui"
import { PlanCard } from "@/components/features/tourist/plan-card"
import { toPlanCard } from "@/lib/utils/plan-card"

export const metadata: Metadata = { title: "Travel History — Tourist Account" }

// Completed trips: saved plans whose dates have passed; drafts never appear here (#177 §6)
export default async function TravelHistoryPage() {
  const session = await requireTourist()
  const trips = await getTravelHistory(session.user.id)
  return (
    <div>
      <AccountPageHeader icon={History} title="Travel History" description="Your completed trips and past travels in Naawan." />
      {trips.length === 0 ? (
        <EmptyState icon={History} title="No completed trips yet" description="Saved plans move here after their travel dates." />
      ) : (
        <div className="space-y-4">{trips.map((p) => <PlanCard key={p.id} plan={toPlanCard(p, true)} />)}</div>
      )}
    </div>
  )
}
