"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bell, Check, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { markNotificationReadAction, markAllReadAction } from "./actions"

interface Notification {
  id: string
  title: string
  message: string
  type: string
  isRead: boolean
  link: string | null
  createdAt: Date
}

const TYPE_COLORS: Record<string, string> = {
  INFO: "bg-sky-50 text-sky-700 border-sky-200",
  SUCCESS: "bg-emerald-50 text-emerald-700 border-emerald-200",
  WARNING: "bg-amber-50 text-amber-700 border-amber-200",
  ERROR: "bg-red-50 text-red-700 border-red-200",
}

export function NotificationsList({
  notifications,
}: {
  notifications: Notification[]
  userId: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const unread = notifications.filter((n: Notification) => !n.isRead)

  function handleMarkAllRead() {
    startTransition(async () => {
      await markAllReadAction()
      router.refresh()
    })
  }

  function handleMarkRead(id: string) {
    startTransition(async () => {
      await markNotificationReadAction(id)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      {unread.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-stone-500">
            {unread.length} unread notification{unread.length !== 1 ? "s" : ""}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={handleMarkAllRead}
            disabled={isPending}
          >
            <CheckCheck className="mr-2 h-4 w-4 text-emerald-600" />
            Mark All Read
          </Button>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-stone-400">
          <Bell className="h-10 w-10 mb-3" />
          <p className="text-sm">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notif: Notification) => (
            <div
              key={notif.id}
              className={cn(
                "flex items-start gap-4 rounded-2xl border p-4 transition-colors",
                notif.isRead
                  ? "bg-white border-stone-200"
                  : "bg-sky-50/50 border-sky-200"
              )}
            >
              <div className={cn("mt-0.5 h-2.5 w-2.5 rounded-full shrink-0 mt-1.5", notif.isRead ? "bg-transparent" : "bg-sky-500")} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  {notif.link ? (
                    <Link href={notif.link} className="text-sm font-semibold text-stone-900 hover:text-emerald-700 hover:underline">{notif.title}</Link>
                  ) : (
                    <p className="text-sm font-semibold text-stone-900">{notif.title}</p>
                  )}
                  <Badge variant="outline" className={`text-[10px] rounded-full ${TYPE_COLORS[notif.type] ?? ""}`}>
                    {notif.type}
                  </Badge>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">{notif.message}</p>
                <div className="flex items-center gap-3 mt-2">
                  <p className="text-xs text-stone-400">
                    {new Date(notif.createdAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  {notif.link && (
                    <Link href={notif.link} className="text-xs text-emerald-600 hover:underline">
                      View →
                    </Link>
                  )}
                </div>
              </div>
              {!notif.isRead && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => handleMarkRead(notif.id)}
                  disabled={isPending}
                  title="Mark as read"
                >
                  <Check className="h-3.5 w-3.5 text-stone-400" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
