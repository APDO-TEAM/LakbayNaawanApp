import { prisma } from "@/lib/db/prisma"
import type { NotificationType } from "@prisma/client"

// The same event reaching a user twice within this window is a duplicate, not a new event (#136).
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000

export async function createNotification(data: {
  userId: string
  title: string
  message: string
  type?: NotificationType
  link?: string
}) {
  const duplicate = await prisma.notification.findFirst({
    where: {
      userId: data.userId,
      title: data.title,
      message: data.message,
      link: data.link ?? null,
      createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
    },
    select: { id: true },
  })
  if (duplicate) return duplicate
  return prisma.notification.create({
    data: {
      userId: data.userId,
      title: data.title,
      message: data.message,
      type: data.type ?? "INFO",
      link: data.link,
    },
  })
}

async function getAdminUserIds(): Promise<string[]> {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  })
  return admins.map((a) => a.id)
}

export async function notifyAdminsAndManager(
  managerId: string | (string | null)[] | null | undefined,
  data: {
    title: string
    message: string
    type?: NotificationType
    link?: string
  },
  /** once: skip anyone who already has a notification with this record's link — a submission retried
   *  after a dropped connection notifies exactly once, never zero times or twice (#155). */
  options: { once?: boolean } = {}
) {
  const adminIds = await getAdminUserIds()
  const recipientIds = new Set(adminIds)
  for (const id of Array.isArray(managerId) ? managerId : [managerId]) if (id) recipientIds.add(id)
  if (options.once && data.link) {
    const notified = await prisma.notification.findMany({ where: { link: data.link, userId: { in: [...recipientIds] } }, select: { userId: true } })
    for (const n of notified) recipientIds.delete(n.userId)
  }

  await Promise.all(
    Array.from(recipientIds).map((userId) =>
      createNotification({ userId, ...data })
    )
  )
}

// A notification about an application or review that no longer exists can't be acted on, so it
// is removed instead of lingering as "needs attention" (#136). Links look like
// /admin/applications/<id>, /manager/establishments/applications/<id> or <feedback page>?highlight=<id>.
const LINK_TARGETS: { pattern: RegExp; exists: (ids: string[]) => Promise<{ id: string }[]> }[] = [
  { pattern: /^\/(?:admin|manager\/establishments)\/applications\/([^/?#]+)/, exists: (ids) => prisma.establishmentApplication.findMany({ where: { id: { in: ids } }, select: { id: true } }) },
  { pattern: /^\/(?:admin|manager)\/feedback\?highlight=([^&#]+)/, exists: (ids) => prisma.feedback.findMany({ where: { id: { in: ids } }, select: { id: true } }) },
  { pattern: /^\/(?:admin\/accommodation-feedback|manager\/accommodations\/feedback)\?highlight=([^&#]+)/, exists: (ids) => prisma.accommodationFeedback.findMany({ where: { id: { in: ids } }, select: { id: true } }) },
  { pattern: /^\/(?:admin\/dining-feedback|manager\/dining\/feedback)\?highlight=([^&#]+)/, exists: (ids) => prisma.diningFeedback.findMany({ where: { id: { in: ids } }, select: { id: true } }) },
  { pattern: /^\/admin\/tourism-feedback\?highlight=([^&#]+)/, exists: (ids) => prisma.tourismFeedback.findMany({ where: { id: { in: ids } }, select: { id: true } }) },
]

async function pruneStaleNotifications(userId: string, onlyUnread = false) {
  const linked = await prisma.notification.findMany({
    where: { userId, link: { not: null }, ...(onlyUnread ? { isRead: false } : {}) },
    select: { id: true, link: true },
  })
  const stale: string[] = []
  await Promise.all(
    LINK_TARGETS.map(async ({ pattern, exists }) => {
      const refs = linked.flatMap((n) => {
        const m = n.link!.match(pattern)
        return m ? [{ id: n.id, target: decodeURIComponent(m[1]) }] : []
      })
      if (!refs.length) return
      const found = new Set((await exists([...new Set(refs.map((r) => r.target))])).map((r) => r.id))
      for (const r of refs) if (!found.has(r.target)) stale.push(r.id)
    })
  )
  if (stale.length) await prisma.notification.deleteMany({ where: { id: { in: stale } } })
}

/** Only the establishment's manager(s): establishment reviews are theirs to handle, not admins' (#165). */
export async function notifyManagers(
  managerIds: string | (string | null)[] | null | undefined,
  data: { title: string; message: string; type?: NotificationType; link?: string },
  options: { once?: boolean } = {}
) {
  const ids = new Set((Array.isArray(managerIds) ? managerIds : [managerIds]).filter((m): m is string => !!m))
  if (options.once && data.link && ids.size) {
    for (const n of await prisma.notification.findMany({ where: { link: data.link, userId: { in: [...ids] } }, select: { userId: true } })) ids.delete(n.userId)
  }
  await Promise.all([...ids].map((userId) => createNotification({ userId, ...data })))
}

export async function getUnreadCount(userId: string): Promise<number> {
  await pruneStaleNotifications(userId, true)
  return prisma.notification.count({
    where: { userId, isRead: false },
  })
}

/** Newest first, every type together; stale ones are removed first. */
export async function getNotifications(userId: string, limit = 20) {
  await pruneStaleNotifications(userId)
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  })
}

export async function markAllRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  })
}

/**
 * One page of the caller's notifications (#282), newest first, all or unread only, with the counts the
 * All / Unread filters show. Stale ones are removed first.
 */
export async function listNotifications(userId: string, o: { unread?: boolean; page?: number; pageSize?: number } = {}) {
  await pruneStaleNotifications(userId)
  const pageSize = Math.min(Math.max(o.pageSize ?? 10, 1), 50)
  const page = Math.max(o.page ?? 1, 1)
  const where = { userId, ...(o.unread ? { isRead: false } : {}) }
  const [items, total, all, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, title: true, message: true, type: true, isRead: true, link: true, createdAt: true } }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ])
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)), counts: { all, unread } }
}
