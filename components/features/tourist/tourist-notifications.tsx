"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Bell, CalendarDays, CheckCheck, Heart, Map, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { markTouristNotificationsReadAction } from "@/app/account/actions"
import { GROUP_LABELS, TOURIST_NOTIFICATION_GROUPS, notificationGroup, type TouristNotificationGroup } from "@/lib/utils/tourist-notifications"
import { cn } from "@/lib/utils"

const ICONS: Record<TouristNotificationGroup, typeof Bell> = { itineraries: Map, saved: Heart, events: CalendarDays, account: UserRound }

interface Item { id: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string }

/** Tourist Account notifications (#177 §11): filters, unread marks, open to the related page, mark as read. */
export function TouristNotifications({ items }: { items: Item[] }) {
  const router = useRouter()
  const [filter, setFilter] = useState<TouristNotificationGroup | "all">("all")
  const [isPending, startTransition] = useTransition()
  const shown = items.filter((n) => filter === "all" || notificationGroup(n.link) === filter)
  const unread = items.some((n) => !n.isRead)
  const today = new Date().toDateString()
  const groups = [
    { label: "Today", list: shown.filter((n) => new Date(n.createdAt).toDateString() === today) },
    { label: "Earlier", list: shown.filter((n) => new Date(n.createdAt).toDateString() !== today) },
  ].filter((g) => g.list.length)

  function markAll() {
    startTransition(async () => { await markTouristNotificationsReadAction(); router.refresh() })
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <nav aria-label="Notification filters" className="flex flex-wrap gap-2">
          {(["all", ...TOURIST_NOTIFICATION_GROUPS] as const).map((g) => (
            <button key={g} type="button" onClick={() => setFilter(g)} aria-pressed={filter === g}
              className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", filter === g ? "bg-emerald-700 text-white" : "border border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
              {g === "all" ? "All Notifications" : GROUP_LABELS[g]}
            </button>
          ))}
        </nav>
        <Button variant="outline" size="sm" className="ml-auto gap-2 rounded-xl" disabled={!unread || isPending} onClick={markAll}><CheckCheck className="h-4 w-4" />Mark All as Read</Button>
      </div>
      {groups.length === 0 ? (
        <p className="rounded-2xl border border-stone-200 bg-white px-4 py-10 text-center text-sm text-stone-500">No notifications here yet.</p>
      ) : groups.map((g) => (
        <section key={g.label} aria-label={g.label} className="mb-5">
          <h2 className="mb-2 text-sm font-bold text-emerald-800">{g.label}</h2>
          <ul className="space-y-2">
            {g.list.map((n) => {
              const Icon = ICONS[notificationGroup(n.link)]
              return (
                <li key={n.id}>
                  <Link href={`/api/notifications/${n.id}/open`} prefetch={false} data-notification={n.isRead ? "read" : "unread"}
                    className={cn("flex items-start gap-3 rounded-2xl border p-4 transition hover:shadow-sm", n.isRead ? "border-stone-200 bg-white" : "border-emerald-200 bg-emerald-50/70")}>
                    {!n.isRead && <span aria-label="Unread" className="mt-4 h-2 w-2 shrink-0 rounded-full bg-amber-400" />}
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", n.isRead ? "bg-stone-100 text-stone-600" : "bg-emerald-700 text-white")}><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-stone-900">{n.title}</span>
                      <span className="block text-sm text-stone-600">{n.message}</span>
                    </span>
                    <time dateTime={n.createdAt} className="shrink-0 text-xs text-stone-500">
                      {new Date(n.createdAt).toLocaleString("en-PH", new Date(n.createdAt).toDateString() === today ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </time>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
