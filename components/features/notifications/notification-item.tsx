import { Bell, CalendarDays, FileText, MessageSquareHeart, Mountain, QrCode, Star, UtensilsCrossed, BedDouble, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { notificationKind, notificationTime, type NotificationKind } from "@/lib/utils/notification-groups"

export interface NotificationRow {
  id: string
  title: string
  message: string
  isRead: boolean
  link: string | null
  createdAt: Date | string
}

const KIND: Record<NotificationKind, { icon: LucideIcon; tint: string }> = {
  application: { icon: FileText, tint: "bg-emerald-50 text-emerald-700" },
  event: { icon: CalendarDays, tint: "bg-orange-50 text-orange-600" },
  "tourism-feedback": { icon: MessageSquareHeart, tint: "bg-emerald-50 text-emerald-700" },
  visitor: { icon: QrCode, tint: "bg-emerald-50 text-emerald-700" },
  dining: { icon: UtensilsCrossed, tint: "bg-orange-50 text-orange-600" },
  activity: { icon: Mountain, tint: "bg-emerald-50 text-emerald-700" },
  review: { icon: Star, tint: "bg-amber-50 text-amber-600" },
  stay: { icon: BedDouble, tint: "bg-sky-50 text-sky-700" },
  general: { icon: Bell, tint: "bg-stone-100 text-stone-600" },
}

/**
 * One notification (#282), in the bell's dropdown and on the full history page: icon, title, message and time;
 * unread ones have a light green background and a green dot. The whole row opens the related page (and marks
 * it read on the way); `action` (e.g. Mark as read) sits above the link.
 */
export function NotificationItem({ n, compact = false, now, action }: { n: NotificationRow; compact?: boolean; now?: Date; action?: React.ReactNode }) {
  const { icon: Icon, tint } = KIND[notificationKind(n.link, n.title)]
  return (
    <li data-notification={n.isRead ? "read" : "unread"}
      className={cn("relative flex items-start gap-3 rounded-xl transition-colors", compact ? "p-2.5" : "border p-4",
        n.isRead ? (compact ? "hover:bg-stone-50" : "border-stone-200 bg-white hover:border-emerald-200") : (compact ? "bg-emerald-50 hover:bg-emerald-100/70" : "border-emerald-200 bg-emerald-50/80 hover:border-emerald-300"))}>
      <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-xl", compact ? "h-10 w-10" : "h-12 w-12", tint)}>
        <Icon className={compact ? "h-5 w-5" : "h-6 w-6"} />
      </span>
      <div className="min-w-0 flex-1">
        <a href={`/api/notifications/${n.id}/open`}
          className={cn("block text-sm text-stone-900 after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-500", n.isRead ? "font-semibold" : "font-bold")}>
          {n.title}{!n.isRead && <span className="sr-only"> (unread)</span>}
        </a>
        <p className={cn("text-sm leading-snug text-stone-600", compact && "line-clamp-2")}>{n.message}</p>
        <p className={cn("mt-1 text-xs", n.isRead ? "text-stone-500" : "font-semibold text-emerald-700")}>{notificationTime(n.createdAt, now)}</p>
      </div>
      {!n.isRead && <span aria-hidden className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" />}
      {action && <div className="relative z-10 shrink-0">{action}</div>}
    </li>
  )
}
