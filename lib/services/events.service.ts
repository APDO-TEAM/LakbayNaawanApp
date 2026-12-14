import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/db/prisma"
import type { EventCategory, EventInput } from "@/lib/validations/event.schema"

/**
 * Events Management (#159). Events are their own records (the table keeps its old name,
 * ActivityAdvertisement): the actual schedule (eventStartAt/eventEndAt) is separate from the
 * publication window (startAt/endAt) that decides when the public website shows them.
 */
export type EventStatus = "UPCOMING" | "ONGOING" | "COMPLETED" | "ARCHIVED"

const EVENT_SELECT = {
  id: true, title: true, description: true, imageUrl: true, imageUrls: true, category: true, venue: true, address: true, lat: true, lng: true,
  organizer: true, entranceFee: true, eventStartAt: true, eventEndAt: true, startAt: true, endAt: true, isActive: true,
} satisfies Prisma.ActivityAdvertisementSelect

export type EventRecord = Prisma.ActivityAdvertisementGetPayload<{ select: typeof EVENT_SELECT }>

const starts = (e: Pick<EventRecord, "eventStartAt" | "startAt">) => e.eventStartAt ?? e.startAt
const ends = (e: Pick<EventRecord, "eventEndAt" | "endAt">) => e.eventEndAt ?? e.endAt

export function eventStatus(e: Pick<EventRecord, "isActive" | "eventStartAt" | "eventEndAt" | "startAt" | "endAt">, now = new Date()): EventStatus {
  if (!e.isActive) return "ARCHIVED"
  if (ends(e) < now) return "COMPLETED"
  return starts(e) <= now ? "ONGOING" : "UPCOMING"
}

/** Admin: every event, soonest first, with its status. */
export async function getAdminEvents() {
  const rows = await prisma.activityAdvertisement.findMany({ select: EVENT_SELECT, orderBy: [{ eventStartAt: "asc" }, { startAt: "asc" }] })
  const now = new Date()
  return rows.map((e) => ({ ...e, status: eventStatus(e, now) }))
}

/**
 * Public Events: active, within their publication window, not over yet — upcoming and ongoing,
 * soonest first. Optional category, search and "happening on" date.
 */
export async function getPublicEvents(o: { category?: EventCategory; q?: string; on?: string; when?: string } = {}) {
  const now = new Date()
  // #315: All Dates, Upcoming (not started yet), This Month (happening this month), or one chosen date
  const ph = new Date(now.getTime() + 8 * 3600_000)
  const monthStart = new Date(Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth(), 1) - 8 * 3600_000)
  const monthEnd = new Date(Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth() + 1, 1) - 8 * 3600_000 - 1)
  const day = o.on && /^\d{4}-\d{2}-\d{2}$/.test(o.on) ? { from: new Date(`${o.on}T00:00:00+08:00`), to: new Date(`${o.on}T23:59:59+08:00`) }
    : o.when === "month" ? { from: monthStart, to: monthEnd } : null
  const q = o.q?.trim()
  const rows = await prisma.activityAdvertisement.findMany({
    where: {
      isActive: true, startAt: { lte: now }, endAt: { gte: now },
      OR: [{ eventEndAt: { gte: now } }, { eventEndAt: null }],
      ...(o.category ? { category: o.category } : {}),
      ...(q ? { AND: [{ OR: [{ title: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { venue: { contains: q, mode: "insensitive" } }] }] } : {}),
      ...(day ? { eventStartAt: { lte: day.to }, eventEndAt: { gte: day.from } } : {}),
      ...(o.when === "upcoming" && !o.on ? { eventStartAt: { gt: now } } : {}),
    },
    select: EVENT_SELECT,
    orderBy: [{ eventStartAt: "asc" }, { startAt: "asc" }],
  })
  return rows.map((e) => ({ ...e, status: eventStatus(e, now) }))
}

/** One public event's details; an event that's over stays viewable while still published. */
export async function getPublicEvent(id: string) {
  const now = new Date()
  const e = await prisma.activityAdvertisement.findFirst({ where: { id, isActive: true, startAt: { lte: now } }, select: EVENT_SELECT })
  return e ? { ...e, status: eventStatus(e, now) } : null
}

function data(d: EventInput) {
  return {
    title: d.title, description: d.description, imageUrl: d.imageUrls[0], imageUrls: d.imageUrls, category: d.category, organizer: d.organizer,
    entranceFee: d.entranceFee && d.entranceFee > 0 ? d.entranceFee : null, venue: d.venue, address: d.address, lat: d.lat, lng: d.lng,
    eventStartAt: new Date(d.eventStartAt), eventEndAt: new Date(d.eventEndAt), startAt: new Date(d.startAt), endAt: new Date(d.endAt), isActive: d.isActive,
  }
}

export const createEvent = (d: EventInput) => prisma.activityAdvertisement.create({ data: data(d), select: { id: true } })
export const updateEvent = (id: string, d: EventInput) => prisma.activityAdvertisement.update({ where: { id }, data: data(d), select: { id: true } })
/** Every image of an event, primary first (older events have only imageUrl). */
export const eventImages = (e: { imageUrl: string; imageUrls: string[] }) => (e.imageUrls.length ? e.imageUrls : [e.imageUrl].filter(Boolean))

export const deleteEvent = (id: string) => prisma.activityAdvertisement.delete({ where: { id } })
export const setEventActive = (id: string, isActive: boolean) => prisma.activityAdvertisement.update({ where: { id }, data: { isActive }, select: { id: true } })
