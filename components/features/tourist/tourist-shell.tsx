"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useRouter } from "next/navigation"
import { touristSignOutAction } from "@/app/account/actions"
import {
  Bell, CalendarDays, Heart, History, Hotel, LayoutDashboard, LogOut, Map, MapPin, Menu, PlusCircle, User, UtensilsCrossed, X,
  type LucideIcon,
} from "lucide-react"
import { Logo } from "@/components/shared/logo"
import { cn } from "@/lib/utils"

interface NavItem { href: string; label: string; icon: LucideIcon; exact?: boolean }

// Tourist Account navigation (#177): own travel first, then browsing, then account
const NAV: NavItem[][] = [
  [
    { href: "/account", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/account/plans", label: "My Plans", icon: Map },
    { href: "/account/new-itinerary", label: "New Itinerary", icon: PlusCircle },
    { href: "/account/history", label: "Travel History", icon: History },
    { href: "/account/saved", label: "Saved Places", icon: Heart },
  ],
  [
    { href: "/account/spots", label: "Tourist Spots", icon: MapPin },
    { href: "/account/dining", label: "Dining", icon: UtensilsCrossed },
    { href: "/account/accommodations", label: "Accommodations", icon: Hotel },
    { href: "/account/events", label: "Events", icon: CalendarDays },
  ],
  [
    { href: "/account/notifications", label: "Notifications", icon: Bell },
    { href: "/account/profile", label: "My Profile", icon: User },
  ],
]

export function TouristShell({ user, unreadCount, children }: { user: { name: string | null; email: string }; unreadCount: number; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  // The mobile menu belongs to the page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const setOpen = (o: boolean) => setOpenOn(o ? pathname : null)
  const firstName = (user.name ?? "Traveler").split(" ")[0]
  const initials = (user.name ?? user.email).split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()
  const active = (i: NavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`))

  const sidebar = (
    <nav aria-label="Tourist Account" className="flex h-full flex-col">
      <div className="flex flex-col items-start gap-2 px-5 pb-4 pt-5">
        <Logo />
        <span className="rounded-full bg-emerald-700 px-3 py-0.5 text-xs font-semibold text-white">Tourist Account</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((group, gi) => (
          <ul key={gi} role="list" className={cn("space-y-0.5", gi > 0 && "mt-3 border-t border-stone-100 pt-3")}>
            {group.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={active(item) ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                    active(item) ? "bg-emerald-700 text-white" : "text-stone-700 hover:bg-emerald-50 hover:text-emerald-800")}>
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/account/notifications" && unreadCount > 0 && (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", active(item) ? "bg-white text-emerald-800" : "bg-amber-400 text-stone-900")}>{unreadCount}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="border-t border-stone-100 p-3">
        <button type="button" onClick={async () => { await touristSignOutAction(); router.replace("/"); router.refresh() }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-50 hover:text-stone-900">
          <LogOut className="h-4 w-4" />Sign Out
        </button>
      </div>
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-[#f3f7f2]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-stone-200 bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"><X className="h-5 w-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* No global search here: search lives on Tourist Spots, Dining and Accommodations only (#177 §12) */}
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-stone-700 hover:bg-stone-100 lg:hidden"><Menu className="h-5 w-5" /></button>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-800 sm:text-base">Hi, {firstName}!</p>
          <Link href="/account/notifications" aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
            className="relative rounded-full border border-stone-200 p-2 text-stone-700 hover:bg-stone-50">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-stone-900">{unreadCount}</span>}
          </Link>
          <Link href="/account/profile" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-stone-50">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{initials}</span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight text-stone-900">{user.name ?? user.email}</span>
              <span className="block text-xs leading-tight text-stone-500">Tourist Account</span>
            </span>
          </Link>
        </header>
        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
