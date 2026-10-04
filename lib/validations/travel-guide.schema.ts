import { z } from "zod"

export const travelGuideSchema = z.object({
  originCity: z.string().min(2, "Origin city is required").max(80),
  isActive: z.boolean().default(true),
  mapImageUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
})

export type TravelGuideInput = z.infer<typeof travelGuideSchema>

export const travelGuideStepSchema = z.object({
  title: z.string().min(2, "Title is required").max(120),
  description: z.string().min(2, "Description is required"),
  transportType: z.string().optional().nullable(),
  estimatedDuration: z.string().optional().nullable(),
  estimatedFare: z.string().optional().nullable(),
})

export type TravelGuideStepInput = z.infer<typeof travelGuideStepSchema>
