import type { Metadata } from "next"
import { Bell } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getNotifications } from "@/lib/services/notifications.service"
import { syncTouristReminders } from "@/lib/services/tourist-notifications.service"
import { AccountPageHeader } from "@/components/features/tourist/account-ui"
import { TouristNotifications } from "@/components/features/tourist/tourist-notifications"

export const metadata: Metadata = { title: "Notifications — Tourist Account" }

export default async function TouristNotificationsPage() {
  const session = await requireTourist()
  await syncTouristReminders(session.user.id)
  const items = await getNotifications(session.user.id, 100)
  return (
    <div>
      <AccountPageHeader icon={Bell} title="Notifications" description="Updates about your itineraries, saved places, events and your account." />
      <TouristNotifications items={items.map((n) => ({ id: n.id, title: n.title, message: n.message, link: n.link, isRead: n.isRead, createdAt: n.createdAt.toISOString() }))} />
    </div>
  )
}
