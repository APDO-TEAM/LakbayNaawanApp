import type { Metadata } from "next"
import { requireManager } from "@/lib/auth/require-manager"
import { AllNotifications } from "@/components/features/notifications/all-notifications"

export const metadata: Metadata = { title: "All Notifications" }

// Full history (#282), opened from the bell's View Previous Notifications (no longer in the sidebar)
export default async function ManagerNotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const session = await requireManager()
  const { filter, page } = await searchParams
  return <AllNotifications userId={session.user.id} panel="manager" filter={filter} page={page} />
}
