import { Menu, Bell } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { UserMenu } from "./user-menu"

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
  const notifHref = user.role === "ADMIN" ? "/admin/notifications" : "/manager/notifications"

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-stone-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6">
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

      {/* Notification bell */}
      <div className="relative">
        <Button variant="ghost" size="icon" asChild aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}>
          <Link href={notifHref}>
            <Bell className="h-5 w-5 text-stone-600" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>
        </Button>
      </div>

      <UserMenu
        name={user.name}
        email={user.email}
        image={user.image}
        role={user.role}
      />
    </header>
  )
}
