import type { Metadata } from "next"
import Link from "next/link"
import { Map, Plus } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getMyPlans, getPlanCounts } from "@/lib/services/tourist-plans.service"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { AccountPageHeader } from "@/components/features/tourist/account-ui"
import { PlanCard } from "@/components/features/tourist/plan-card"
import { toPlanCard } from "@/lib/utils/plan-card"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "My Plans — Tourist Account" }

// Saved and draft itineraries (#177 §4)
export default async function MyPlansPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [{ show }, session] = await Promise.all([searchParams, requireTourist()])
  const filter = show === "drafts" ? "draft" : show === "saved" ? "saved" : "all"
  const [plans, counts] = await Promise.all([getMyPlans(session.user.id, filter), getPlanCounts(session.user.id)])
  const tabs = [
    { key: "all", label: `All Plans (${counts.plans})`, href: "/account/plans" },
    { key: "draft", label: `Drafts (${counts.drafts})`, href: "/account/plans?show=drafts" },
    { key: "saved", label: `Saved (${counts.saved})`, href: "/account/plans?show=saved" },
  ]
  return (
    <div>
      <AccountPageHeader icon={Map} title="My Plans" description="Your saved and draft itineraries.">
        <Button asChild className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Link href="/account/new-itinerary"><Plus className="mr-1.5 h-4 w-4" />New Itinerary</Link></Button>
      </AccountPageHeader>
      <nav aria-label="Plan filters" className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={filter === t.key ? "page" : undefined}
            className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", filter === t.key ? "bg-emerald-700 text-white" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>{t.label}</Link>
        ))}
      </nav>
      {plans.length === 0 ? (
        <EmptyState icon={Map} title={filter === "draft" ? "No drafts" : filter === "saved" ? "No saved plans" : "No plans yet"}
          description="Plan a trip with Plan My Itinerary and save it here." />
      ) : (
        <div className="space-y-4">{plans.map((p) => <PlanCard key={p.id} plan={toPlanCard(p)} />)}</div>
      )}
    </div>
  )
}
