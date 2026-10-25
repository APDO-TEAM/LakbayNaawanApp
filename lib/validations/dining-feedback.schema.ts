import { z } from "zod"
import { reviewFields } from "@/lib/validations/feedback.schema"

export const diningFeedbackSchema = z.object(reviewFields)

export type DiningFeedbackInput = z.infer<typeof diningFeedbackSchema>
