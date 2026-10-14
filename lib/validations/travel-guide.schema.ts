import { z } from "zod"

export const travelGuideSchema = z.object({
  originCity: z.string().min(2, "Origin city is required").max(80),
  label: z.string().min(2, "Label is required").max(60).default("Primary Route"),
  isActive: z.boolean().default(true),
  mapImageUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  notes: z.string().max(2000).optional().nullable(),
})

export type TravelGuideInput = z.infer<typeof travelGuideSchema>

export const travelGuideStepSchema = z.object({
  title: z.string().min(2, "Title is required").max(120),
  description: z.string().min(2, "Description is required"),
  transportType: z.string().optional().nullable(),
  fromLocation: z.string().optional().nullable(),
  toLocation: z.string().optional().nullable(),
  transferPoint: z.string().optional().nullable(),
  estimatedDuration: z.string().optional().nullable(),
  estimatedFare: z.string().optional().nullable(),
  bookingUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
})

export type TravelGuideStepInput = z.infer<typeof travelGuideStepSchema>
