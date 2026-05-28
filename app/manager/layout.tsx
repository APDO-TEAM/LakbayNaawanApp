import { requireManager } from "@/lib/auth/require-manager"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { DashboardShell } from "@/components/features/dashboard/dashboard-shell"

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireManager()
  const unreadCount = await getUnreadCount(session.user.id)

  return (
    <DashboardShell
      role="manager"
      panelLabel="Manager Panel"
      unreadCount={unreadCount}
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        role: session.user.role,
      }}
    >
      {children}
    </DashboardShell>
  )
}
