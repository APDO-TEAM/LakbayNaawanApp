import type { PlanSnapshot } from "@/lib/services/tourist-plans.service"

// A guest's itinerary kept in this browser while they sign in or create an account, so it can be
// saved to My Plans as soon as they come back (#211). Never sent anywhere until they're signed in.
const KEY = "ln-pending-plan"
export interface PendingPlan { snapshot: PlanSnapshot; name: string; finalized: boolean; at: number }

export function keepPendingPlan(p: Omit<PendingPlan, "at">) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() })); return true } catch { return false }
}

/** The kept plan if it's from the last day, removed from the browser once read. */
export function takePendingPlan(): PendingPlan | null {
  try {
    const raw = localStorage.getItem(KEY)
    localStorage.removeItem(KEY)
    const p = raw ? (JSON.parse(raw) as PendingPlan) : null
    return p && Date.now() - p.at < 24 * 60 * 60 * 1000 ? p : null
  } catch { return null }
}

export const RESUME_PATH = "/itinerary?resume=pending"
