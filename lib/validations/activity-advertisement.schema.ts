import { z } from "zod"

export const activityAdvertisementBaseSchema = z.object({
  activityId: z.string().min(1, "Select an activity"),
  imageUrl: z.string().url("Enter a valid image URL"),
  title: z.string().min(2, "Title is required").max(120),
  description: z.string().max(500).optional().nullable(),
  startAt: z.string().min(1, "Start date is required"),
  endAt: z.string().min(1, "End date is required"),
  isActive: z.boolean().default(true),
})

export const activityAdvertisementSchema = activityAdvertisementBaseSchema.refine(
  (data) => new Date(data.endAt) >= new Date(data.startAt),
  { message: "End date must be on or after the start date", path: ["endAt"] }
)

export type ActivityAdvertisementInput = z.infer<typeof activityAdvertisementSchema>
