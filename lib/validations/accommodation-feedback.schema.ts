import { z } from "zod"

export const accommodationFeedbackSchema = z.object({
  rating: z.number().int().min(1, "Rating is required").max(5),
  comment: z.string().max(1000).optional(),
  visitorName: z.string().max(120).optional(),
})

export type AccommodationFeedbackInput = z.infer<typeof accommodationFeedbackSchema>
