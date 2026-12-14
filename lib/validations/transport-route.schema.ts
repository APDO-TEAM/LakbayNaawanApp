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

/** #380: the ride types offered when adding fare routes — Motorcycle, Bajaj and Habal-habal (no Tricycle) */
export const ROUTE_FORM_TYPES = ["MOTORCYCLE", "BAJAJ", "HABAL_HABAL"] as const

/** #380: Add Route with several From and To locations */
export const transportRouteMultiSchema = z.object({
  fromSpotIds: z.array(z.string().min(1)).min(1, "Select at least one From location").max(60),
  toSpotIds: z.array(z.string().min(1)).min(1, "Select at least one To location").max(60),
  transportTypes: z.array(z.enum(TRANSPORT_TYPES)).min(1, "Select at least one transport type"),
  fare: z.number().min(0, "Fare can't be negative"),
  isBidirectional: z.boolean().default(true),
  isActive: z.boolean().default(true),
}).refine((d) => d.fromSpotIds.some((f) => d.toSpotIds.some((t) => t !== f)), { message: "From and To locations must be different", path: ["toSpotIds"] })

/**
 * #405: the ride types shown in Transportation Fare Routes. Outdated ones (Tricycle, Van, Jeepney) are
 * hidden there; their records are kept as they are.
 */
export const SHOWN_ROUTE_TYPES = [...ROUTE_FORM_TYPES, "WALKING"] as const

/** #405: editing a grouped route — each ride type has its own fare, direction and status */
export const routeFaresSchema = z.object({
  fromSpotId: z.string().min(1),
  toSpotId: z.string().min(1),
  fares: z.array(z.object({
    transportType: z.enum(SHOWN_ROUTE_TYPES),
    fare: z.number({ message: "Enter the fare price" }).min(0, "Fare can't be negative"),
    isBidirectional: z.boolean(),
    isActive: z.boolean(),
  })).min(1, "Enter at least one fare").max(SHOWN_ROUTE_TYPES.length)
    .refine((l) => new Set(l.map((f) => f.transportType)).size === l.length, "Each transport type can have only one fare"),
})
export type RouteFaresInput = z.infer<typeof routeFaresSchema>

/** #380: Save Selected Routes from Routes Needing Fare Information */
export const missingFaresSchema = z.array(z.object({
  fromSpotId: z.string().min(1),
  toSpotId: z.string().min(1),
  transportTypes: z.array(z.enum(TRANSPORT_TYPES)).min(1, "Choose the transport type of every selected route"),
  fare: z.number({ message: "Enter the fare of every selected route" }).min(0, "Fare can't be negative"),
  isBidirectional: z.boolean(),
})).min(1, "Select at least one route").max(100)
