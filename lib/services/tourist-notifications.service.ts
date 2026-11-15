import { prisma } from "@/lib/db/prisma"
import { createNotification } from "@/lib/services/notifications.service"

// Tourist Account notifications (#177 §11), from real system information. Trip and event reminders
// and newly published events are added when the tourist opens their account — each only once, since
// a notification with the same link is never sent twice. Saved place updates are sent when the spot is edited.

const DAY = 24 * 60 * 60 * 1000
const fmt = (d: Date) => d.toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })

export async function syncTouristReminders(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, role: true } })
  if (user?.role !== "TOURIST") return
  const now = new Date()
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const [trips, events, sent] = await Promise.all([
    // Saved plans starting within 3 days
    prisma.itinerary.findMany({ where: { userId, planStatus: "SAVED", startDate: { gte: today, lte: new Date(today.getTime() + 3 * DAY) } }, select: { id: true, name: true, startDate: true } }),
    // Published events that are current or upcoming
    prisma.activityAdvertisement.findMany({ where: { isActive: true, endAt: { gte: now } }, select: { id: true, title: true, startAt: true, createdAt: true } }),
    prisma.notification.findMany({ where: { userId, link: { not: null } }, select: { link: true, title: true } }),
  ])
  const has = (link: string, title: string) => sent.some((n) => n.link === link && n.title === title)
  const jobs: Promise<unknown>[] = []
  for (const t of trips) {
    const link = `/itinerary?plan=${t.id}`
    if (!has(link, "Your Trip Reminder")) jobs.push(createNotification({ userId, title: "Your Trip Reminder", message: `You have a planned trip "${t.name}" on ${fmt(t.startDate!)}. Review your itinerary and prepare for your visit.`, link }))
  }
  for (const e of events) {
    const link = `/account/events/${e.id}`
    // Published after the account was created
    if (e.createdAt > user.createdAt && !has(link, "New Event in Naawan")) jobs.push(createNotification({ userId, title: "New Event in Naawan", message: `A new event "${e.title}" has been published. Check the event details and schedule.`, link }))
    // Starting within 2 days
    if (e.startAt >= now && e.startAt.getTime() - now.getTime() <= 2 * DAY && !has(link, "Upcoming Event")) jobs.push(createNotification({ userId, title: "Upcoming Event", message: `"${e.title}" starts on ${fmt(e.startAt)}.`, link }))
  }
  await Promise.all(jobs)
}

type Watched = { status: string; openingTime: string | null; closingTime: string | null; adultFee: number | null; childFee: number | null; seniorFee: number | null; entryFee: number | null; amenities: { id: string }[] }

export const SPOT_WATCH_SELECT = { status: true, openingTime: true, closingTime: true, adultFee: true, childFee: true, seniorFee: true, entryFee: true, amenities: { select: { id: true } } } as const

/** Tells tourists who saved a spot when its hours, fees or amenities change (#177 §11). */
export async function notifySavedPlaceUpdate(spot: { id: string; name: string; slug: string }, before: Watched, after: Watched) {
  if (after.status !== "PUBLISHED") return
  const changed: string[] = []
  if (before.openingTime !== after.openingTime || before.closingTime !== after.closingTime) changed.push("operating hours")
  if (before.adultFee !== after.adultFee || before.childFee !== after.childFee || before.seniorFee !== after.seniorFee || before.entryFee !== after.entryFee) changed.push("entrance fees")
  const ids = (a: Watched) => a.amenities.map((x) => x.id).sort().join(",")
  if (ids(before) !== ids(after)) changed.push("available amenities")
  if (!changed.length) return
  const savers = await prisma.savedPlace.findMany({ where: { spotId: spot.id, user: { role: "TOURIST", status: "ACTIVE" } }, select: { userId: true } })
  const what = changed.length > 1 ? `${changed.slice(0, -1).join(", ")} and ${changed.at(-1)}` : changed[0]
  await Promise.all(savers.map((s) => createNotification({ userId: s.userId, title: "Saved Place Update", message: `"${spot.name}" has updated its ${what}. View the latest information.`, link: `/account/spots/${spot.slug}` })))
}
