import { Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { UserMenu } from "./user-menu"
import { NotificationBell } from "@/components/features/notifications/notification-bell"

interface DashboardHeaderProps {
  onMenuOpen: () => void
  unreadCount?: number
  user: {
    name?: string | null
    email?: string | null
    image?: string | null
    role: string
  }
}

export function DashboardHeader({ onMenuOpen, user, unreadCount = 0 }: DashboardHeaderProps) {
  return (
    <header data-app-header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-stone-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuOpen}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <div className="flex-1" />

      {/* Notification bell: a dropdown with the recent notifications (#282) */}
      <NotificationBell panel={user.role === "ADMIN" ? "admin" : "manager"} unreadCount={unreadCount} />

      <UserMenu
        name={user.name}
        email={user.email}
        image={user.image}
        role={user.role}
      />
    </header>
  )
}
