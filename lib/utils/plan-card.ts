import type { PlanListItem } from "@/lib/services/tourist-plans.service"
import type { PlanCardData } from "@/components/features/tourist/plan-card"

const fmt = (d: Date) => d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })

/** My Plans / Travel History card data from a plan row (#177). */
export function toPlanCard(p: PlanListItem, completed = false): PlanCardData {
  const places = [...new Set(p.stops.map((s) => s.spot.name))]
  const dates = p.startDate
    ? p.endDate && p.endDate.getTime() !== p.startDate.getTime() ? `${fmt(p.startDate)} – ${fmt(p.endDate)} (${p.numberOfDays} days)` : `${fmt(p.startDate)} (1 day)`
    : `${p.numberOfDays} day${p.numberOfDays !== 1 ? "s" : ""}`
  return {
    id: p.id, name: p.name, status: completed ? "COMPLETED" : p.planStatus, dates, people: p.groupSize, cost: p.totalEstimatedCost,
    edited: `${p.planStatus === "DRAFT" ? "Last edited" : "Saved"} ${fmt(p.updatedAt)}`,
    cover: p.stops.find((s) => s.spot.coverImage)?.spot.coverImage ?? null, places,
  }
}
