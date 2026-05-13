import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth/require-admin"
import { getNotifications } from "@/lib/services/notifications.service"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationsList } from "./notifications-list"

export const metadata: Metadata = { title: "Notifications" }

export default async function AdminNotificationsPage() {
  const session = await requireAdmin()
  const notifications = await getNotifications(session.user.id, 50)

  return (
    <div>
      <PageHeader title="Notifications" description="Your recent notifications and alerts." />
      <NotificationsList notifications={notifications} userId={session.user.id} />
    </div>
  )
}
