import { requireManager } from "@/lib/auth/require-manager"
import { getUnreadCount } from "@/lib/services/notifications.service"
import { getManagerEstablishments } from "@/lib/auth/ownership"
import { DashboardShell } from "@/components/features/dashboard/dashboard-shell"
import type { UserRole } from "@/types/user"

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await requireManager()
  const role = session.user.role as UserRole
  const unreadCount = await getUnreadCount(session.user.id)
  const establishments = role === "ADMIN" ? [] : await getManagerEstablishments()
  const managerNavFlags = {
    hasSpot: establishments.some((e) => e.type === "SPOT"),
    hasDining: establishments.some((e) => e.type === "DINING"),
    hasAccommodation: establishments.some((e) => e.type === "ACCOMMODATION"),
  }

  return (
    <DashboardShell
      role="manager"
      panelLabel="Manager Panel"
      unreadCount={unreadCount}
      managerNavFlags={managerNavFlags}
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
