import { requireAdmin } from "@/lib/auth/require-admin"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { countNewApplications } from "@/lib/services/establishment-applications.service"
import { DashboardShell } from "@/components/features/dashboard/dashboard-shell"

// This (protected) route group exists so app/admin/login stays a sibling OUTSIDE this
// layout. Every route nested here goes through requireAdmin(), which redirects
// unauthenticated visitors to /admin/login — if the login page itself were nested here
// too, that redirect would target itself, producing an infinite loop.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireAdmin()
  const [unreadCount, newApplications] = await Promise.all([getUnreadCount(session.user.id), countNewApplications()])

  return (
    <DashboardShell
      role="admin"
      panelLabel="Admin Panel"
      unreadCount={unreadCount}
      newApplicationsCount={newApplications}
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
