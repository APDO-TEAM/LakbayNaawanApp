import { requireAdmin } from "@/lib/auth/require-admin"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { DashboardShell } from "@/components/features/dashboard/dashboard-shell"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireAdmin()
  const unreadCount = await getUnreadCount(session.user.id)

  return (
    <DashboardShell
      role="admin"
      panelLabel="Admin Panel"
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
