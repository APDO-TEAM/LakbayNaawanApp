import { z } from "zod"

export const transportFareSchema = z.object({
  originName: z.string().min(2, "Origin is required"),
  destinationName: z.string().min(2, "Destination is required"),
  originLat: z.number().optional(),
  originLng: z.number().optional(),
  destLat: z.number().optional(),
  destLng: z.number().optional(),
  transportType: z.enum(["HABAL_HABAL", "TRICYCLE", "BAJAJ", "VAN", "WALKING"]),
  baseFare: z.number().min(0, "Base fare must be non-negative"),
  farePerPerson: z.number().min(0).default(0),
  durationMinutes: z.number().int().positive().optional(),
  distanceKm: z.number().min(0).optional(),
  notes: z.string().optional(),
  isActive: z.boolean().default(true),
})

export type TransportFareInput = z.infer<typeof transportFareSchema>
