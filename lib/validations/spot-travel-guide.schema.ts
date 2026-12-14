import { z } from "zod"
import { TRANSPORT_TYPES } from "@/lib/validations/transport-route.schema"

/** Every Travel Guide starts here (#163). */
export const TRAVEL_GUIDE_START = "Naawan Bus Terminal"

export const travelGuideStepSchema = z.object({
  transportType: z.enum(TRANSPORT_TYPES),
  // One instruction per line; a guide's rides that share a route share the same instructions (#239)
  instruction: z.string().trim().min(1, "Add at least one instruction").max(1500, "Keep the instructions under 1,500 characters"),
  boardingLocation: z.string().trim().min(1, "Add where to board for every step").max(120),
  dropOffLocation: z.string().trim().min(1, "Add where to get off for every step").max(120),
  // A registered Transport Fare Route (its current fare is used), or the step's own fare; neither → Fare Not Available
  fareRouteId: z.string().min(1).nullable().default(null),
  fare: z.number().min(0, "Fare can't be negative").nullable().default(null),
})

export const spotTravelGuideSchema = z.object({
  spotId: z.string().min(1, "Select a tourist spot"),
  steps: z.array(travelGuideStepSchema).min(1, "Add at least one step").max(10, "A guide can have up to 10 steps"),
  estimatedTravelTime: z.string().trim().max(60).nullable().default(null),
  isActive: z.boolean().default(true),
})

export type TravelGuideStepInput = z.infer<typeof travelGuideStepSchema>
export type SpotTravelGuideInput = z.infer<typeof spotTravelGuideSchema>
