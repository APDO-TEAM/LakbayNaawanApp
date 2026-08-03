import { z } from "zod"

export const feedbackSchema = z.object({
  rating: z.number().int().min(1, "Rating is required").max(5),
  comment: z.string().max(1000).optional(),
  visitorName: z.string().max(120).optional(),
})

export type FeedbackInput = z.infer<typeof feedbackSchema>

export const managerSpotUpdateSchema = z.object({
  shortDesc: z.string().min(10).max(280).optional(),
  description: z.string().min(10).optional(),
  openingTime: z.string().optional(),
  closingTime: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.union([z.literal(""), z.string().email()]).optional(),
  facebookUrl: z.union([z.literal(""), z.string().url()]).optional(),
  googleMapsUrl: z.union([z.literal(""), z.string().url()]).optional(),
  safetyNotes: z.string().optional(),
  travelTips: z.string().optional(),
  rulesAndRegulations: z.string().optional(),
})

export type ManagerSpotUpdateInput = z.infer<typeof managerSpotUpdateSchema>
