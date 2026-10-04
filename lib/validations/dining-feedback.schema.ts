import { z } from "zod"

export const diningFeedbackSchema = z.object({
  rating: z.number().int().min(1, "Rating is required").max(5),
  comment: z.string().max(1000).optional(),
  visitorName: z.string().max(120).optional(),
})

export type DiningFeedbackInput = z.infer<typeof diningFeedbackSchema>
