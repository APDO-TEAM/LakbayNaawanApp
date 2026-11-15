import { requireTourist } from "@/lib/auth/require-tourist"
import { getTouristProfile } from "@/lib/services/tourist-account.service"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { syncTouristReminders } from "@/lib/services/tourist-notifications.service"
import { TouristShell } from "@/components/features/tourist/tourist-shell"

export const dynamic = "force-dynamic"

// Every Tourist Account page (#177): signed-in tourists only, inside the Tourist Account shell
export default async function TouristAccountLayout({ children }: { children: React.ReactNode }) {
  const session = await requireTourist()
  // Trip and event reminders count in the bell as soon as the tourist opens their account
  await syncTouristReminders(session.user.id).catch((err) => console.warn("[tourist] reminders failed:", err))
  const [profile, unread] = await Promise.all([getTouristProfile(session.user.id), getUnreadCount(session.user.id)])
  return (
    <TouristShell user={{ name: profile?.name ?? null, email: profile?.email ?? session.user.email ?? "" }} unreadCount={unread}>
      {children}
    </TouristShell>
  )
}
