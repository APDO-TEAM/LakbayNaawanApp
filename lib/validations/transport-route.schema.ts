import { z } from "zod"

export const TRANSPORT_TYPES = ["HABAL_HABAL", "TRICYCLE", "BAJAJ", "VAN", "JEEPNEY", "WALKING", "MOTORCYCLE"] as const

/** The ride types offered when registering fares and guides (#240); older routes keep their own type */
export const FORM_TRANSPORT_TYPES = ["HABAL_HABAL", "BAJAJ", "MOTORCYCLE", "WALKING"] as const

export const TRANSPORT_TYPE_LABELS: Record<typeof TRANSPORT_TYPES[number], string> = {
  HABAL_HABAL: "Habal-habal",
  TRICYCLE: "Tricycle",
  BAJAJ: "Bajaj",
  VAN: "Van",
  JEEPNEY: "Jeepney",
  WALKING: "Walking",
  MOTORCYCLE: "Motorcycle",
}

export const transportRouteSchema = z
  .object({
    fromSpotId: z.string().min(1, "Select a From location"),
    toSpotId: z.string().min(1, "Select a To location"),
    transportType: z.enum(TRANSPORT_TYPES),
    fare: z.number().min(0, "Fare can't be negative"),
    isBidirectional: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.fromSpotId !== data.toSpotId, {
    message: "From and To locations must be different",
    path: ["toSpotId"],
  })

export type TransportRouteInput = z.infer<typeof transportRouteSchema>

/**
 * Add / Edit Transportation Route (#240): one From location, several To locations and ride types
 * that share one fare. Saving registers every destination × ride combination (Walking is free).
 */
export const transportRouteBatchSchema = z
  .object({
    fromSpotId: z.string().min(1, "Select a From location"),
    toSpotIds: z.array(z.string().min(1)).min(1, "Select at least one To location").max(60),
    transportTypes: z.array(z.enum(TRANSPORT_TYPES)).min(1, "Select at least one transport type"),
    fare: z.number().min(0, "Fare can't be negative"),
    isBidirectional: z.boolean().default(true),
    isActive: z.boolean().default(true),
  })
  .refine((d) => !d.toSpotIds.includes(d.fromSpotId), { message: "From and To locations must be different", path: ["toSpotIds"] })

export type TransportRouteBatchInput = z.infer<typeof transportRouteBatchSchema>
