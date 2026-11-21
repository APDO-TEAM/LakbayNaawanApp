import { z } from "zod"

export const EVENT_CATEGORIES = ["FESTIVAL", "CULTURAL", "ENTERTAINMENT", "COMMUNITY", "OTHER"] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]
export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  FESTIVAL: "Festival", CULTURAL: "Cultural", ENTERTAINMENT: "Entertainment", COMMUNITY: "Community", OTHER: "Other",
}

const when = (msg: string) => z.string().min(1, msg).refine((v) => !Number.isNaN(Date.parse(v)), msg)
// Plain letters (#266): "styled" Unicode text pasted from social media (𝐍𝐀𝐀𝐖𝐀𝐍) becomes NAAWAN,
// so every event title shows in the site's own font
const plain = (s: z.ZodString) => s.transform((v) => v.normalize("NFKC"))
export const MAX_EVENT_IMAGES = 10

/**
 * An event (#159): what it is, where and when it happens, and — separately — when it's shown on the
 * website. A location on the map must be inside Naawan (checked by the action).
 */
export const eventSchema = z.object({
  title: plain(z.string().trim().min(2, "Enter the event name").max(120)),
  description: plain(z.string().trim().min(10, "Describe the event (at least a sentence)").max(2000)),
  /** Every image, the primary (listing card) first (#266) */
  imageUrls: z.array(z.string().url()).min(1, "Upload the event poster or image").max(MAX_EVENT_IMAGES, `Upload at most ${MAX_EVENT_IMAGES} images`),
  category: z.enum(EVENT_CATEGORIES, { message: "Choose an event category" }),
  organizer: plain(z.string().trim().min(2, "Enter the organizer").max(120)),
  entranceFee: z.number().min(0, "The fee can't be negative").nullable(),
  venue: plain(z.string().trim().min(2, "Enter the venue").max(120)),
  address: z.string().trim().min(2, "Enter the address").max(200),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  eventStartAt: when("Set when the event starts"),
  eventEndAt: when("Set when the event ends"),
  startAt: when("Set when the event appears on the website"),
  endAt: when("Set when the event stops appearing on the website"),
  isActive: z.boolean(),
})
  // Same-day and multi-day events are fine; only an end that isn't later than the start is an error (#266)
  .refine((d) => Date.parse(d.eventEndAt) > Date.parse(d.eventStartAt), { message: "The event's end date and time must be later than its start", path: ["eventEndAt"] })
  .refine((d) => Date.parse(d.endAt) > Date.parse(d.startAt), { message: "The publication's end date and time must be later than its start", path: ["endAt"] })

export type EventInput = z.infer<typeof eventSchema>
