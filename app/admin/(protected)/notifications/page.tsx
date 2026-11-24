import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth/require-admin"
import { AllNotifications } from "@/components/features/notifications/all-notifications"

export const metadata: Metadata = { title: "All Notifications" }

// Full history (#282), opened from the bell's View Previous Notifications (no longer in the sidebar)
export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const session = await requireAdmin()
  const { filter, page } = await searchParams
  return <AllNotifications userId={session.user.id} panel="admin" filter={filter} page={page} />
}
