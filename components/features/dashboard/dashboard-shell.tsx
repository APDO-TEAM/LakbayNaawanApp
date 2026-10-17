"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  MapPin,
  UtensilsCrossed,
  Users,
  BarChart2,
  QrCode,
  UserCog,
  Settings,
  Tag,
  Store,
  Building2,
  Star,
  MessageSquare,
  Bell,
  FileText,
  FileBarChart,
  Route,
  Sparkles,
  Hotel,
  Megaphone,
  Milestone,
  ClipboardCheck,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/shared/logo"
import { DashboardHeader } from "./dashboard-header"
import { Breadcrumbs } from "./breadcrumbs"
import { cn } from "@/lib/utils"

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
}

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/applications", label: "Applications", icon: ClipboardCheck },
  { href: "/admin/destinations", label: "Tourist Spots", icon: MapPin },
  { href: "/admin/dining", label: "Dining", icon: UtensilsCrossed },
  { href: "/admin/accommodations", label: "Accommodations", icon: Hotel },
  { href: "/admin/activities", label: "Activities", icon: Sparkles },
  { href: "/admin/activity-ads", label: "Activity Ads", icon: Megaphone },
  { href: "/admin/travel-guides", label: "Travel Guides", icon: Milestone },
  { href: "/admin/transport-routes", label: "Transport Fare Routes", icon: Route },
  { href: "/admin/visitors", label: "Visitor Records", icon: Users },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquare },
  { href: "/admin/dining-feedback", label: "Dining Reviews", icon: MessageSquare },
  { href: "/admin/accommodation-feedback", label: "Accommodation Reviews", icon: MessageSquare },
  { href: "/admin/reports", label: "Reports", icon: BarChart2 },
  { href: "/admin/ai-themes", label: "AI Itinerary Themes", icon: Sparkles },
  { href: "/admin/qr-codes", label: "QR Codes", icon: QrCode },
  { href: "/admin/users", label: "Users", icon: UserCog },
  { href: "/admin/notifications", label: "Notifications", icon: Bell },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText },
  { href: "/admin/settings/categories", label: "Categories", icon: Tag },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: true },
]

function buildManagerNav(flags?: ManagerNavFlags): NavItem[] {
  const hasSpot = flags?.hasSpot ?? true
  const hasDining = flags?.hasDining ?? false
  const hasAccommodation = flags?.hasAccommodation ?? false

  return [
    { href: "/manager", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/manager/establishments", label: "My Establishments", icon: Building2 },
    ...(hasSpot
      ? [
          { href: "/manager/spot", label: "Tourist Spot", icon: Store },
          { href: "/manager/activities", label: "Activities Offered", icon: Sparkles },
          { href: "/manager/visitors", label: "Visitors", icon: Users },
          { href: "/manager/feedback", label: "Feedback", icon: Star },
          { href: "/manager/reports", label: "Reports", icon: FileBarChart },
          { href: "/manager/qr-codes", label: "QR Codes", icon: QrCode },
        ]
      : []),
    ...(hasDining
      ? [
          { href: "/manager/dining", label: "Dining", icon: UtensilsCrossed },
          { href: "/manager/dining/feedback", label: "Dining Reviews", icon: MessageSquare },
        ]
      : []),
    ...(hasAccommodation
      ? [
          { href: "/manager/accommodations", label: "Accommodations", icon: Hotel },
          { href: "/manager/accommodations/feedback", label: "Accommodation Reviews", icon: MessageSquare },
        ]
      : []),
    { href: "/manager/notifications", label: "Notifications", icon: Bell },
    { href: "/manager/settings", label: "Settings", icon: Settings },
  ]
}

export interface ManagerNavFlags {
  hasSpot: boolean
  hasDining: boolean
  hasAccommodation: boolean
}

interface DashboardShellProps {
  children: React.ReactNode
  panelLabel: string
  role: "admin" | "manager"
  unreadCount?: number
  /** Admin only: applications no admin has opened yet. */
  newApplicationsCount?: number
  managerNavFlags?: ManagerNavFlags
  user: {
    name?: string | null
    email?: string | null
    image?: string | null
    role: string
  }
}

export function DashboardShell({
  children,
  panelLabel,
  role,
  unreadCount = 0,
  newApplicationsCount = 0,
  managerNavFlags,
  user,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [liveUnreadCount, setLiveUnreadCount] = useState(unreadCount)
  const pathname = usePathname()
  const navItems = role === "admin" ? ADMIN_NAV : buildManagerNav(managerNavFlags)

  // Re-sync when the server-rendered count changes (adjusting state during
  // render, not in an effect, avoids an extra render pass).
  const [prevUnreadCount, setPrevUnreadCount] = useState(unreadCount)
  if (unreadCount !== prevUnreadCount) {
    setPrevUnreadCount(unreadCount)
    setLiveUnreadCount(unreadCount)
  }
  const [liveNewApplications, setLiveNewApplications] = useState(newApplicationsCount)
  const [prevNewApplications, setPrevNewApplications] = useState(newApplicationsCount)
  if (newApplicationsCount !== prevNewApplications) {
    setPrevNewApplications(newApplicationsCount)
    setLiveNewApplications(newApplicationsCount)
  }
  // Red counts beside nav items (Revision Report v2 §7/§8).
  const navBadges: Record<string, number> = {
    "/admin/applications": liveNewApplications,
    "/admin/notifications": liveUnreadCount,
    "/manager/notifications": liveUnreadCount,
  }

  useEffect(() => {
    let cancelled = false

    async function pollUnreadCount() {
      try {
        const res = await fetch("/api/notifications/unread-count")
        if (!res.ok) return
        const data: { count: number; newApplications?: number } = await res.json()
        if (!cancelled) {
          setLiveUnreadCount(data.count)
          if (data.newApplications !== undefined) setLiveNewApplications(data.newApplications)
        }
      } catch {
        // Network hiccup — the next poll will retry.
      }
    }

    const interval = setInterval(pollUnreadCount, 20_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return (
    <div className="flex min-h-screen bg-stone-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-white border-r border-stone-200 transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center gap-2 sm:gap-3 border-b border-stone-100 px-4 sm:px-5">
          <Logo />
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-5 pt-4 pb-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-stone-400">
            {panelLabel}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5" role="list">
            {navItems.map(({ href, label, icon: Icon, exact }) => {
              const isActive = exact
                ? pathname === href
                : pathname.startsWith(href)
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{label}</span>
                    {(navBadges[href] ?? 0) > 0 && (
                      <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white" aria-label={`${navBadges[href]} new`}>
                        {navBadges[href] > 99 ? "99+" : navBadges[href]}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col min-w-0">
        <DashboardHeader onMenuOpen={() => setSidebarOpen(true)} user={user} unreadCount={liveUnreadCount} />
        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          <Breadcrumbs />
          {children}
        </main>
      </div>
    </div>
  )
}
