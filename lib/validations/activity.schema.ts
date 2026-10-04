import { z } from "zod"

export const activitySchema = z.object({
  name: z.string().min(2, "Name is required").max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  icon: z.string().optional(),
  isActive: z.boolean().default(true),
})

export type ActivityInput = z.infer<typeof activitySchema>

// Richer fields for when an Activity also serves as a standalone,
// browsable listing (photos, price, schedule) rather than just a
// lightweight tag attached to tourist spots. Kept separate from
// activitySchema above so the simple Settings -> Activities tag manager
// is unaffected.
export const activityListingSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  icon: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  price: z.number().min(0, "Price can't be negative").optional().nullable(),
  scheduleInfo: z.string().optional().nullable(),
  associatedSpotId: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
})

export type ActivityListingInput = z.infer<typeof activityListingSchema>
