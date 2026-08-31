import type { Metadata } from "next"
import { requireManager } from "@/lib/auth/require-manager"
import { getNotifications } from "@/lib/services/notifications.service"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationsList } from "@/app/admin/(protected)/notifications/notifications-list"

export const metadata: Metadata = { title: "Notifications" }

export default async function ManagerNotificationsPage() {
  const session = await requireManager()
  const notifications = await getNotifications(session.user.id, 50)

  return (
    <div>
      <PageHeader title="Notifications" description="Your recent notifications and alerts." />
      <NotificationsList notifications={notifications} userId={session.user.id} />
    </div>
  )
}
