import Link from "next/link"
import { Bell, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { groupNotifications } from "@/lib/utils/notification-groups"
import { listNotifications } from "@/lib/services/notifications.service"
import { NotificationItem } from "./notification-item"
import { MarkAllReadButton, MarkReadButton } from "./mark-read-buttons"

const PAGE_SIZE = 10

/**
 * All Notifications (#282): the full history, opened from the bell's View Previous Notifications. All / Unread,
 * grouped New, Today and Earlier, Mark as Read and Mark All as Read, ten per page.
 */
export async function AllNotifications({ userId, panel, filter, page }: { userId: string; panel: "admin" | "manager"; filter?: string; page?: string }) {
  const unread = filter === "unread"
  const data = await listNotifications(userId, { unread, page: Number(page) || 1, pageSize: PAGE_SIZE })
  const base = `/${panel}/notifications`
  const href = (o: { unread?: boolean; page?: number }) => {
    const q = new URLSearchParams()
    if (o.unread ?? unread) q.set("filter", "unread")
    if (o.page && o.page > 1) q.set("page", String(o.page))
    return q.size ? `${base}?${q}` : base
  }
  const now = new Date()
  const groups = groupNotifications(data.items, now)
  const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1
  const to = Math.min(data.page * data.pageSize, data.total)
  const pill = (on: boolean) => cn("inline-flex items-center gap-1.5 rounded-full border px-5 py-2 text-sm font-semibold transition-colors", on ? "border-emerald-800 bg-emerald-800 text-white" : "border-stone-300 bg-white text-stone-700 hover:border-emerald-300")
  const pages = pageList(data.page, data.pages)

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="flex items-center gap-3 text-3xl font-bold text-stone-900"><Bell aria-hidden className="h-7 w-7" />All Notifications</h1>
        <p className="mt-1 text-stone-500">View your recent and previous system notifications.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Show" className="flex gap-2">
          <Link href={href({ unread: false })} aria-current={!unread ? "page" : undefined} className={pill(!unread)}>All ({data.counts.all})</Link>
          <Link href={href({ unread: true })} aria-current={unread ? "page" : undefined} className={pill(unread)}>
            Unread ({data.counts.unread}){data.counts.unread > 0 && <span aria-hidden className="h-2 w-2 rounded-full bg-emerald-500" />}
          </Link>
        </nav>
        {data.counts.unread > 0 && <MarkAllReadButton />}
      </div>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-white py-16 text-stone-500">
          <Bell className="mb-3 h-10 w-10 text-stone-300" />
          <p className="text-sm">{unread ? "You're all caught up." : "No notifications yet"}</p>
        </div>
      ) : groups.map((g) => (
        <section key={g.label} aria-label={g.label} className="space-y-2">
          <h2 className="rounded-lg bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-800">{g.label}</h2>
          <ul className="space-y-2">
            {g.items.map((n) => <NotificationItem key={n.id} n={n} now={now} action={!n.isRead ? <MarkReadButton id={n.id} title={n.title} /> : undefined} />)}
          </ul>
        </section>
      ))}

      {data.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-stone-500">Showing {from}–{to} of {data.total} notification{data.total !== 1 ? "s" : ""}</p>
          {data.pages > 1 && (
            <nav aria-label="Pages" className="flex items-center gap-1.5">
              <PageLink href={data.page > 1 ? href({ page: data.page - 1 }) : null} label="Previous page"><ChevronLeft className="h-4 w-4" />Previous</PageLink>
              {pages.map((p, i) => p === "…"
                ? <span key={`gap${i}`} className="px-1 text-stone-400">…</span>
                : <Link key={p} href={href({ page: p })} aria-current={p === data.page ? "page" : undefined}
                    className={cn("flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-semibold", p === data.page ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>{p}</Link>)}
              <PageLink href={data.page < data.pages ? href({ page: data.page + 1 }) : null} label="Next page">Next<ChevronRight className="h-4 w-4" /></PageLink>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}

function PageLink({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  // #328: Previous / Next with their names, beside the page numbers
  const cls = "flex h-9 items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-700"
  return href ? <Link href={href} aria-label={label} className={cn(cls, "hover:border-emerald-300")}>{children}</Link> : <span role="link" aria-label={label} aria-disabled="true" className={cn(cls, "opacity-40")}>{children}</span>
}

/** 1 2 3 … 13 style page numbers */
function pageList(current: number, total: number): (number | "…")[] {
  const want = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total))
  if (current <= 3) [2, 3].forEach((p) => p <= total && want.add(p))
  const sorted = [...want].sort((a, b) => a - b)
  const out: (number | "…")[] = []
  sorted.forEach((p, i) => { if (i && p - sorted[i - 1] > 1) out.push("…"); out.push(p) })
  return out
}
