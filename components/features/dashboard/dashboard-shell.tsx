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
  UserCog,
  Settings,
  Building2,
  Star,
  MessageSquare,
  FileText,
  FileBarChart,
  Route,
  Sparkles,
  Hotel,
  Megaphone,
  Milestone,
  ClipboardCheck,
  ChevronDown,
  X,
  Signpost,
  BedDouble,
  SlidersHorizontal,
  QrCode,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/shared/logo"
import { DashboardHeader } from "./dashboard-header"
import { NOTIFICATIONS_CHANGED } from "@/lib/utils/notification-links"
import { BackButton } from "@/components/shared/back-button"
import { cn } from "@/lib/utils"

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
  exact?: boolean
  /** Other pages (exact paths) that also count as this item, e.g. its Manage page. */
  alsoActive?: string[]
}

export interface NavGroup {
  group: string
  icon: LucideIcon
  items: NavItem[]
  /** When set, the group header is itself a page (e.g. "all establishments"). */
  href?: string
}

export type NavEntry = NavItem | NavGroup

const isGroup = (e: NavEntry): e is NavGroup => "group" in e

// Revision Report v2 §8: Dashboard + five collapsible categories.
const ADMIN_NAV: NavEntry[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  {
    group: "Establishments",
    icon: Building2,
    items: [
      { href: "/admin/applications", label: "Applications", icon: ClipboardCheck },
      { href: "/admin/destinations", label: "Tourist Spots", icon: MapPin },
      { href: "/admin/dining", label: "Dining Establishments", icon: UtensilsCrossed },
      { href: "/admin/accommodations", label: "Accommodations", icon: Hotel },
    ],
  },
  // Things to Do and Events stand alone; itinerary data has its own group (#160)
  { href: "/admin/activities", label: "Things to Do", icon: Sparkles },
  { href: "/admin/events-ads", label: "Events", icon: Megaphone },
  {
    group: "Itinerary Management",
    icon: Route,
    items: [
      { href: "/admin/transport-routes", label: "Transport Fare Routes", icon: Route },
      { href: "/admin/ai-themes", label: "Itinerary Themes", icon: Sparkles },
    ],
  },
  // How to get to each tourist spot from Naawan Bus Terminal (#163)
  { href: "/admin/travel-guides", label: "Travel Guide", icon: Signpost },
  {
    group: "Visitors & Reviews",
    icon: Users,
    items: [
      { href: "/admin/visitors", label: "Visitor Records", icon: Users },
      // Establishment reviews belong to their managers; admins see Naawan Tourism Feedback (#165)
      { href: "/admin/tourism-feedback", label: "Naawan Tourism Feedback", icon: MessageSquare },
    ],
  },
  {
    group: "Reports",
    icon: BarChart2,
    items: [{ href: "/admin/reports", label: "Tourism Reports", icon: FileBarChart }],
  },
  {
    group: "System",
    icon: Settings,
    items: [
      { href: "/admin/users", label: "Accounts", icon: UserCog },
      { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText },
      // #299: System Configuration (reference data, Admin only) and the Admin's own Account Settings
      { href: "/admin/settings", label: "System Configuration", icon: SlidersHorizontal, exact: true,
        alsoActive: ["/admin/settings/categories", "/admin/settings/amenities", "/admin/settings/dining-tags", "/admin/settings/activities"] },
      { href: "/admin/settings/account", label: "Account Settings", icon: Settings },
    ],
  },
]

/**
 * Back navigation (#301) for inner pages that aren't below a sidebar page: the full notification history,
 * and a Manager's establishment management pages (opened from
 * My Establishments). Everything else below a sidebar page gets "Back to <that page>" automatically.
 */
const EXTRA_BACK: Record<string, { href: string; label: string }> = {
  "/admin/notifications": { href: "/admin", label: "Dashboard" },
  "/manager/notifications": { href: "/manager", label: "Dashboard" },
  "/manager/spot": { href: "/manager/establishments", label: "My Establishments" },
  "/manager/dining": { href: "/manager/establishments", label: "My Establishments" },
  "/manager/accommodations": { href: "/manager/establishments", label: "My Establishments" },
}

/** Reviews (#288): a single Reviews link for one establishment type, an expandable menu for several */
function reviewsEntry(pages: NavItem[]): NavEntry[] {
  if (pages.length === 0) return []
  if (pages.length === 1) return [{ ...pages[0], label: "Reviews", icon: Star }]
  return [{ group: "Reviews", icon: Star, items: pages }]
}

function buildManagerNav(flags?: ManagerNavFlags): NavEntry[] {
  const hasSpot = flags?.hasSpot ?? true
  const hasDining = flags?.hasDining ?? false
  const hasAccommodation = flags?.hasAccommodation ?? false

  const reviewPages: NavItem[] = [
    ...(hasSpot ? [{ href: "/manager/feedback", label: "Tourist Spot Reviews", icon: MapPin }] : []),
    ...(hasAccommodation ? [{ href: "/manager/accommodations/feedback", label: "Accommodation Reviews", icon: BedDouble }] : []),
    ...(hasDining ? [{ href: "/manager/dining/feedback", label: "Dining Reviews", icon: UtensilsCrossed }] : []),
  ]

  // Revision Report v2 §3 / v3 §6.1: the manager's establishment types are nested
  // under My Establishments and open the type's management page.
  return [
    { href: "/manager", label: "Dashboard", icon: LayoutDashboard, exact: true },
    {
      group: "My Establishments",
      href: "/manager/establishments",
      icon: Building2,
      // Only the types this manager has, each opening its management page directly (Revision Report v3 §6.1)
      items: [
        ...(hasSpot ? [{ href: "/manager/spot", label: "Tourist Spots", icon: MapPin }] : []),
        ...(hasDining ? [{ href: "/manager/dining", label: "Dining Establishments", icon: UtensilsCrossed, exact: true }] : []),
        ...(hasAccommodation ? [{ href: "/manager/accommodations", label: "Accommodations", icon: Hotel, exact: true }] : []),
      ],
    },
    ...(hasSpot ? [{ href: "/manager/activities", label: "Things to Do", icon: Sparkles }] : []),
    // Visitor Check-In covers tourist spots and accommodations, never dining (Revision Report v3 §10.1)
    ...(hasSpot || hasAccommodation ? [{ href: "/manager/visitors", label: "Visitors", icon: Users }] : []),
    // Reviews (#288): one entry; a manager of several establishment types gets one expandable Reviews
    // menu with a page per type
    ...reviewsEntry(reviewPages),
    ...(hasSpot ? [{ href: "/manager/reports", label: "Reports", icon: FileBarChart }] : []),
    // QR Codes (#287): every establishment's Check-In and Review QR in one place
    ...(hasSpot || hasDining || hasAccommodation ? [{ href: "/manager/qr-codes", label: "QR Codes", icon: QrCode }] : []),
    { href: "/manager/settings", label: "Account Settings", icon: Settings },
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
  // Escape closes the phone/tablet menu
  useEffect(() => {
    if (!sidebarOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSidebarOpen(false) }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sidebarOpen])
  const [liveUnreadCount, setLiveUnreadCount] = useState(unreadCount)
  const pathname = usePathname()
  const navItems = role === "admin" ? ADMIN_NAV : buildManagerNav(managerNavFlags)

  // "/admin/dining" must not light up on "/admin/dining-feedback".
  const isItemActive = (item: NavItem) =>
    (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)) ||
    (item.alsoActive ?? []).includes(pathname)
  // Every dropdown starts collapsed after login (#268): a submenu opens only when its parent is
  // clicked and closes when it's clicked again. The parent stays highlighted while one of its pages is open.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const toggleGroup = (g: string) => setExpanded((c) => { const n = new Set(c); if (n.has(g)) n.delete(g); else n.add(g); return n })

  // Pages below a sidebar page get "← Back to <that page>" (Revision Report v3 §1.1)
  const navTargets = navItems.flatMap((e) =>
    isGroup(e) ? [...(e.href ? [{ href: e.href, label: e.group }] : []), ...e.items.map((i) => ({ href: i.href, label: i.label }))] : [{ href: e.href, label: e.label }]
  )
  const backTarget = EXTRA_BACK[pathname] ?? (navTargets.some((t) => t.href === pathname)
    ? null
    : navTargets
        .filter((t) => pathname.startsWith(`${t.href}/`) && t.href.split("/").length > 2)
        .sort((a, b) => b.href.length - a.href.length)[0] ?? null)

  function renderLink(item: NavItem, nested = false) {
    const active = isItemActive(item)
    const badge = navBadges[item.href] ?? 0
    return (
      <Link
        href={item.href}
        onClick={() => setSidebarOpen(false)}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
          nested ? "py-2" : "py-2.5",
          active ? "bg-emerald-50 text-emerald-700" : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
        )}
        aria-current={active ? "page" : undefined}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        <span className="flex-1">{item.label}</span>
        {badge > 0 && (
          <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white" aria-label={`${badge} new`}>
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </Link>
    )
  }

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
    // Opening or marking a notification read updates the bell right away (#136)
    window.addEventListener(NOTIFICATIONS_CHANGED, pollUnreadCount)
    return () => {
      cancelled = true
      clearInterval(interval)
      window.removeEventListener(NOTIFICATIONS_CHANGED, pollUnreadCount)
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
          "fixed inset-y-0 left-0 z-30 flex w-64 max-w-[85vw] flex-col bg-white border-r border-stone-200 transition-[transform,visibility] duration-200 lg:visible lg:translate-x-0 lg:static lg:z-auto",
          // Closed on a phone or tablet: off screen and out of the Tab order (#219)
          sidebarOpen ? "translate-x-0" : "-translate-x-full max-lg:invisible"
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
            {navItems.map((entry) => {
              if (!isGroup(entry)) return <li key={entry.href}>{renderLink(entry)}</li>
              const open = expanded.has(entry.group)
              const groupBadge = entry.items.reduce((n, i) => n + (navBadges[i.href] ?? 0), 0)
              const panelId = `nav-${entry.group.replace(/\W+/g, "-").toLowerCase()}`
              return (
                <li key={entry.group} className="mt-1 border-t border-stone-100 pt-1 first:mt-0 first:border-t-0">
                  {entry.href ? (
                    // Header is a page (all establishments) + a separate toggle.
                    <div className={cn("flex items-center rounded-xl", pathname === entry.href ? "bg-emerald-50" : "hover:bg-stone-50")}>
                      <Link
                        href={entry.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={pathname === entry.href ? "page" : undefined}
                        className={cn("flex flex-1 items-center gap-3 px-3 py-2.5 text-sm font-semibold", pathname === entry.href || entry.items.some(isItemActive) ? "text-emerald-700" : "text-stone-800")}
                      >
                        <entry.icon className="h-4 w-4 shrink-0" />
                        {entry.group}
                      </Link>
                      <button type="button" onClick={() => toggleGroup(entry.group)} aria-expanded={open} aria-controls={panelId} aria-label={`${open ? "Collapse" : "Expand"} ${entry.group}`} className="px-3 py-2.5">
                        <ChevronDown className={cn("h-4 w-4 text-stone-400 transition-transform", open && "rotate-180")} />
                      </button>
                    </div>
                  ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(entry.group)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                      entry.items.some(isItemActive) ? "text-emerald-800" : "text-stone-800 hover:bg-stone-50"
                    )}
                  >
                    <entry.icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{entry.group}</span>
                    {!open && groupBadge > 0 && <span className="h-2 w-2 rounded-full bg-red-500" aria-label="has new items" />}
                    <ChevronDown className={cn("h-4 w-4 text-stone-400 transition-transform", open && "rotate-180")} />
                  </button>
                  )}
                  {open && (
                    <ul id={panelId} className="mt-0.5 space-y-0.5 pl-3" role="list">
                      {entry.items.map((item) => <li key={item.href}>{renderLink(item, true)}</li>)}
                    </ul>
                  )}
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
          {/* #403: room for the notification, so it never covers the page's buttons */}
          <div aria-hidden className="h-[var(--toast-space,0px)] transition-[height] duration-200" />
          {backTarget && <BackButton href={backTarget.href} label={backTarget.label} className="mb-4" />}
          {children}
        </main>
      </div>
    </div>
  )
}
