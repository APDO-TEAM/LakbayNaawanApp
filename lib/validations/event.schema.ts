import { z } from "zod"

export const EVENT_CATEGORIES = ["FESTIVAL", "CULTURAL", "ENTERTAINMENT", "COMMUNITY", "OTHER"] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]
export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  FESTIVAL: "Festival", CULTURAL: "Cultural", ENTERTAINMENT: "Entertainment", COMMUNITY: "Community", OTHER: "Other",
}

const when = (msg: string) => z.string().min(1, msg).refine((v) => !Number.isNaN(Date.parse(v)), msg)

/**
 * An event (#159): what it is, where and when it happens, and — separately — when it's shown on the
 * website. A location on the map must be inside Naawan (checked by the action).
 */
export const eventSchema = z.object({
  title: z.string().trim().min(2, "Enter the event name").max(120),
  description: z.string().trim().min(10, "Describe the event (at least a sentence)").max(2000),
  imageUrl: z.string().url("Upload the event poster or image"),
  category: z.enum(EVENT_CATEGORIES, { message: "Choose an event category" }),
  organizer: z.string().trim().min(2, "Enter the organizer").max(120),
  entranceFee: z.number().min(0, "The fee can't be negative").nullable(),
  venue: z.string().trim().min(2, "Enter the venue").max(120),
  address: z.string().trim().min(2, "Enter the address").max(200),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  eventStartAt: when("Set when the event starts"),
  eventEndAt: when("Set when the event ends"),
  startAt: when("Set when the event appears on the website"),
  endAt: when("Set when the event stops appearing on the website"),
  isActive: z.boolean(),
})
  .refine((d) => Date.parse(d.eventEndAt) >= Date.parse(d.eventStartAt), { message: "The event must end after it starts", path: ["eventEndAt"] })
  .refine((d) => Date.parse(d.endAt) >= Date.parse(d.startAt), { message: "The publication must end after it starts", path: ["endAt"] })

export type EventInput = z.infer<typeof eventSchema>
