import { z } from "zod"

export const activityOfferingSchema = z.object({
  activityId: z.string().min(1, "Choose an activity"),
  photoUrl: z.string().url().optional().nullable(),
  description: z.string().trim().max(1000, "Keep the description under 1,000 characters").optional().nullable(),
  isActive: z.boolean().default(true),
})

export type ActivityOfferingInput = z.infer<typeof activityOfferingSchema>
