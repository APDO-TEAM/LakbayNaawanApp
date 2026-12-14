import { z } from "zod"

export const MAX_OFFERING_PHOTOS = 10

// The manager's Add / Edit Thing to Do form (#246), with counters
export const OFFERING_LIMITS = { name: 80, description: 600, accessInfo: 200, bestTimeToVisit: 100, visitorTips: 400 } as const

const optional = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`).optional().nullable().transform((v) => v || null)

export const thingToDoSchema = z.object({
  name: z.string().trim().min(2, "Enter the activity name").max(OFFERING_LIMITS.name),
  photoUrls: z.array(z.string().refine((v) => /^https?:\/\//.test(v) || v.startsWith("/"), "Upload the photo again")).min(1, "Add at least one photo").max(MAX_OFFERING_PHOTOS, `Upload at most ${MAX_OFFERING_PHOTOS} photos`),
  description: z.string().trim().min(10, "Describe the activity and what visitors can expect").max(OFFERING_LIMITS.description),
  accessInfo: optional(OFFERING_LIMITS.accessInfo, "Entrance / Access Information"),
  bestTimeToVisit: optional(OFFERING_LIMITS.bestTimeToVisit, "Best Time to Visit"),
  visitorTips: optional(OFFERING_LIMITS.visitorTips, "Visitor Tips"),
})

export type ThingToDoInput = z.infer<typeof thingToDoSchema>

// The Reject Activity popup (#246 mockup); "Other reason" needs a typed explanation
export const REJECTION_REASONS = [
  "Inappropriate activity or content",
  "Not relevant to the tourist spot",
  "Unsafe or prohibited activity",
  "Misleading or false information",
] as const
export const OTHER_REASON = "Other reason"

export const reviewSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVED") }),
  z.object({ decision: z.literal("REJECTED"), reason: z.string().trim().min(3, "Type the reason for rejecting this activity").max(300) }),
])
