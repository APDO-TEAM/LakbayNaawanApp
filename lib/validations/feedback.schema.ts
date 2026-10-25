import { z } from "zod"

export const MAX_REVIEW_PHOTOS = 5
export const MAX_REVIEW_PHOTO_MB = 5

/**
 * The review form shared by Tourist Spot, Accommodation and Dining (Revision Report v3 §9.3):
 * rating and comment required, up to 5 optional photos from our own storage.
 */
export const reviewFields = {
  rating: z.number().int().min(1, "Rating is required").max(5),
  comment: z.string().trim().min(3, "Please write a short review").max(1000),
  visitorName: z.string().max(120).optional(),
  photoUrls: z
    .array(z.string().url().refine((u) => u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`), "Invalid photo URL"))
    .max(MAX_REVIEW_PHOTOS, `Add at most ${MAX_REVIEW_PHOTOS} photos`)
    .default([]),
}

export const feedbackSchema = z.object(reviewFields)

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
