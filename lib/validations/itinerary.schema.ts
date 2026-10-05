import { z } from "zod"

export const ITINERARY_THEMES = [
  "COMPLETE_CIRCUIT",
  "NATURE_WATERFALLS",
  "MOUNTAIN_ADVENTURE",
  "RELAXATION_WELLNESS",
  "FOOD_LOCAL",
  "FAMILY_FRIENDLY",
  "BUDGET_FRIENDLY",
] as const

export const PACE_OPTIONS = ["RELAXED", "BALANCED", "PACKED"] as const

export const tripDetailsSchema = z.object({
  startDate: z.string().min(1, "Start date is required"),
  startingLocation: z.string().min(2, "Starting location is required").max(120),
  // Captured from the map pin when the tourist picks a specific starting
  // point — used to sequence the itinerary route from their actual location.
  // Falls back to the Naawan Bus Terminal's coordinates when not provided.
  startingLat: z.number().min(-90).max(90).optional(),
  startingLng: z.number().min(-180).max(180).optional(),
  numberOfDays: z.number().int().min(1, "At least 1 day required").max(7, "Maximum 7 days"),
  adultCount: z.number().int().min(1, "At least 1 adult required").max(200, "Maximum 200 travelers"),
  childCount: z.number().int().min(0).max(200, "Maximum 200 travelers").default(0),
  seniorCount: z.number().int().min(0).max(200, "Maximum 200 travelers").default(0),
  budget: z.number().min(1, "Budget must be greater than 0"),
  preferredTransport: z
    .enum(["HABAL_HABAL", "TRICYCLE", "BAJAJ", "VAN", "JEEPNEY", "WALKING"])
    .optional(),
  includeMeals: z.boolean().default(false),
  includeCottage: z.boolean().default(false),
  // Opt-in only — day trips (even multi-day ones where the tourist already
  // has lodging arranged) must not have accommodation cost auto-added.
  includeAccommodation: z.boolean().default(false),
  pace: z.enum(PACE_OPTIONS).default("BALANCED"),
  hasOwnVehicle: z.boolean().default(false),
})

export type TripDetailsInput = z.infer<typeof tripDetailsSchema>

export const themeSchema = z.object({
  theme: z.enum(ITINERARY_THEMES),
})

export type ThemeInput = z.infer<typeof themeSchema>

export const generateItinerarySchema = tripDetailsSchema.merge(themeSchema)
export type GenerateItineraryInput = z.infer<typeof generateItinerarySchema>

// Re-prices and re-times a tourist-edited stop sequence (after add/remove/
// reorder) without re-running the AI selection algorithm — the tourist has
// already chosen the destinations and order, so this only recomputes route
// distance/time/fees and the resulting budget totals for that exact sequence.
export const recalculateItinerarySchema = z.object({
  tripDetails: generateItinerarySchema,
  arrangement: z
    .array(
      z.object({
        spotId: z.string().min(1),
        dayNumber: z.number().int().min(1),
        order: z.number().int().min(1),
      })
    )
    .min(1, "At least one destination is required"),
})
export type RecalculateItineraryInput = z.infer<typeof recalculateItinerarySchema>

export const saveItinerarySchema = z.object({
  name: z.string().min(2, "Name is required").max(120).default("My Naawan Trip"),
  tripDetails: tripDetailsSchema,
  theme: z.enum(ITINERARY_THEMES),
  stops: z.array(
    z.object({
      spotId: z.string().min(1),
      dayNumber: z.number().int().min(1),
      order: z.number().int().min(1),
      estimatedArrivalTime: z.string().optional(),
      estimatedDurationMinutes: z.number().int().min(15).default(120),
      entranceCost: z.number().min(0).default(0),
      transportCostFromPrevious: z.number().min(0).default(0),
      distanceFromPreviousKm: z.number().min(0).optional(),
      notes: z.string().optional(),
    })
  ),
  totalEntranceCost: z.number().min(0),
  totalTransportCost: z.number().min(0),
  totalActivityCost: z.number().min(0).default(0),
  totalMealCost: z.number().min(0),
  totalAccommodationCost: z.number().min(0).default(0),
  totalEstimatedCost: z.number().min(0),
  budgetStatus: z.enum(["WITHIN_BUDGET", "NEAR_LIMIT", "OVER_BUDGET"]),
  generationNotes: z.string().optional(),
})

export type SaveItineraryInput = z.infer<typeof saveItinerarySchema>
