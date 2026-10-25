import { z } from "zod"
import { reviewFields } from "@/lib/validations/feedback.schema"

export const accommodationFeedbackSchema = z.object(reviewFields)

export type AccommodationFeedbackInput = z.infer<typeof accommodationFeedbackSchema>
