import { z } from "zod"

export const MAX_OFFERING_PHOTOS = 10

// Character limits shown as counters in the Edit Activity Offered panel.
export const OFFERING_LIMITS = {
  description: 500,
  whatToExpect: 300,
  suitableFor: 200,
  bestTimeToVisit: 100,
  whatToBring: 200,
  accessInfo: 200,
  safetyReminders: 300,
} as const

const text = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`).optional().nullable()

export const activityOfferingSchema = z.object({
  activityId: z.string().min(1, "Choose an activity"),
  photoUrls: z.array(z.string().url()).max(MAX_OFFERING_PHOTOS, `Upload at most ${MAX_OFFERING_PHOTOS} photos`).default([]),
  description: text(OFFERING_LIMITS.description, "Description"),
  whatToExpect: text(OFFERING_LIMITS.whatToExpect, "What to Expect"),
  suitableFor: text(OFFERING_LIMITS.suitableFor, "Suitable For"),
  bestTimeToVisit: text(OFFERING_LIMITS.bestTimeToVisit, "Best Time to Visit"),
  whatToBring: text(OFFERING_LIMITS.whatToBring, "What to Bring"),
  accessInfo: text(OFFERING_LIMITS.accessInfo, "Entrance / Access Information"),
  safetyReminders: text(OFFERING_LIMITS.safetyReminders, "Safety Reminders"),
  isActive: z.boolean().default(true),
})

export type ActivityOfferingInput = z.infer<typeof activityOfferingSchema>
