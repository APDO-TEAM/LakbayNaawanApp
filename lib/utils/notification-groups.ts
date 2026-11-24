// Notification dropdown and history (#282): New (unread), Today and Earlier, a kind per link for the icon,
// and short "2m ago" times. Days are Philippine days.

export type NotificationGroup = "New" | "Today" | "Earlier"
export type NotificationKind = "application" | "event" | "tourism-feedback" | "visitor" | "dining" | "activity" | "review" | "stay" | "general"

const PH_DAY = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10)

/** New = not read yet; read ones go to Today or Earlier by the day they arrived. */
export function notificationGroup(n: { isRead: boolean; createdAt: Date | string }, now = new Date()): NotificationGroup {
  if (!n.isRead) return "New"
  return PH_DAY(new Date(n.createdAt)) === PH_DAY(now) ? "Today" : "Earlier"
}

export function groupNotifications<T extends { isRead: boolean; createdAt: Date | string }>(items: T[], now = new Date()) {
  const groups: { label: NotificationGroup; items: T[] }[] = [{ label: "New", items: [] }, { label: "Today", items: [] }, { label: "Earlier", items: [] }]
  for (const n of items) groups.find((g) => g.label === notificationGroup(n, now))!.items.push(n)
  return groups.filter((g) => g.items.length > 0)
}

export function notificationKind(link: string | null | undefined, title = ""): NotificationKind {
  const s = `${link ?? ""} ${title}`.toLowerCase()
  if (/application/.test(s)) return "application"
  if (/event|activity-ads|events-ads/.test(s)) return "event"
  if (/tourism-feedback|tourism feedback/.test(s)) return "tourism-feedback"
  if (/visitor|check-in|check in/.test(s)) return "visitor"
  if (/dining/.test(s)) return "dining"
  if (/activities|things to do|activity/.test(s)) return "activity"
  if (/accommodation/.test(s)) return "stay"
  if (/feedback|review/.test(s)) return "review"
  return "general"
}

/** "Just now", "2m ago", "3h ago", then "Yesterday at 10:32 AM" or "Nov 22, 2026 at 7:46 PM". */
export function notificationTime(createdAt: Date | string, now = new Date()): string {
  const d = new Date(createdAt)
  const mins = Math.floor((now.getTime() - d.getTime()) / 60_000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const time = d.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })
  if (PH_DAY(d) === PH_DAY(now)) return mins < 12 * 60 ? `${Math.floor(mins / 60)}h ago` : `Today at ${time}`
  if (PH_DAY(d) === PH_DAY(new Date(now.getTime() - 86_400_000))) return `Yesterday at ${time}`
  return `${d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })} at ${time}`
}
