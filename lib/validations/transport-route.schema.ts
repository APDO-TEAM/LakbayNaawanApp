import { z } from "zod"

export const TRANSPORT_TYPES = ["HABAL_HABAL", "TRICYCLE", "BAJAJ", "VAN", "JEEPNEY", "WALKING"] as const

export const TRANSPORT_TYPE_LABELS: Record<typeof TRANSPORT_TYPES[number], string> = {
  HABAL_HABAL: "Habal-habal",
  TRICYCLE: "Tricycle",
  BAJAJ: "Bajaj",
  VAN: "Van",
  JEEPNEY: "Jeepney",
  WALKING: "Walking",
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
