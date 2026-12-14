"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { Bell, CheckCheck, ChevronRight, Loader2 } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { groupNotifications } from "@/lib/utils/notification-groups"
import { NOTIFICATIONS_CHANGED } from "@/lib/utils/notification-links"
import { markAllReadAction } from "@/app/admin/(protected)/notifications/actions"
import { NotificationItem, type NotificationRow } from "./notification-item"

type Filter = "all" | "unread"

/**
 * The bell's dropdown (#282), the same for Admin and Manager: All / Unread, the recent notifications grouped
 * New, Today and Earlier, Mark all as read, and View Previous Notifications for the full history page.
 */
export function NotificationBell({ panel, unreadCount }: { panel: "admin" | "manager"; unreadCount: number }) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>("all")
  const [items, setItems] = useState<NotificationRow[] | null>(null)
  const [counts, setCounts] = useState({ all: 0, unread: unreadCount })
  const [pending, startTransition] = useTransition()
  const history = `/${panel}/notifications`

  const load = useCallback(async (f: Filter) => {
    try {
      const res = await fetch(`/api/notifications?filter=${f}&limit=8`, { cache: "no-store" })
      if (!res.ok) return
      const data: { items: NotificationRow[]; counts: { all: number; unread: number } } = await res.json()
      setItems(data.items)
      setCounts(data.counts)
    } catch {
      // Offline for a moment: keep what is shown
    }
  }, [])

  // While open, it refreshes when notifications are read elsewhere
  useEffect(() => {
    if (!open) return
    const again = () => void load(filter)
    window.addEventListener(NOTIFICATIONS_CHANGED, again)
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, again)
  }, [open, filter, load])

  function show(f: Filter) {
    setFilter(f)
    setItems(null)
    void load(f)
  }

  function markAll() {
    startTransition(async () => {
      await markAllReadAction()
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
      await load(filter)
    })
  }

  const now = new Date()
  const groups = items ? groupNotifications(items, now) : []
  const pill = (on: boolean) => cn("rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors", on ? "border-emerald-800 bg-emerald-800 text-white" : "border-stone-300 bg-white text-stone-700 hover:border-emerald-300")

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) show(filter) }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
          <Bell className="h-[22px] w-[22px] text-stone-800" strokeWidth={2.2} />
          {unreadCount > 0 && (
            <span data-testid="unread-badge" className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} aria-label="Notifications" className="w-[400px] max-w-[calc(100vw-1.5rem)] rounded-2xl p-0 shadow-xl">
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <h2 className="text-xl font-bold text-stone-900">Notifications</h2>
          <button type="button" onClick={markAll} disabled={pending || counts.unread === 0}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:text-stone-400 disabled:hover:bg-transparent">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}Mark all as read
          </button>
        </div>
        <div role="group" aria-label="Show" className="flex gap-2 px-4 pt-3">
          <button type="button" aria-pressed={filter === "all"} className={pill(filter === "all")} onClick={() => show("all")}>All</button>
          <button type="button" aria-pressed={filter === "unread"} className={pill(filter === "unread")} onClick={() => show("unread")}>Unread ({counts.unread})</button>
        </div>
        <div className="max-h-[min(60vh,460px)] overflow-y-auto px-2 pb-2 pt-1">
          {items === null ? (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>
          ) : groups.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">{filter === "unread" ? "You're all caught up." : "No notifications yet."}</p>
          ) : groups.map((g, i) => (
            <section key={g.label} aria-label={g.label} className="pt-2">
              <div className="flex items-center justify-between px-2 pb-1">
                <h3 className="text-base font-bold text-stone-900">{g.label}</h3>
                {i === 0 && <Link href={history} onClick={() => setOpen(false)} className="text-xs font-semibold text-emerald-700 hover:underline">See all</Link>}
              </div>
              <ul className="space-y-1">{g.items.map((n) => <NotificationItem key={n.id} n={n} compact now={now} />)}</ul>
            </section>
          ))}
        </div>
        <div className="border-t border-stone-100 p-3">
          <Link href={history} onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100">
            View Previous Notifications<ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
