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
  // 0 = no budget set: the budget is an optional preference in the planner (#162)
  budget: z.number().min(0, "Budget can't be negative"),
  preferredTransport: z
    .enum(["HABAL_HABAL", "TRICYCLE", "BAJAJ", "VAN", "JEEPNEY", "WALKING", "MOTORCYCLE"])
    .optional(),
  includeMeals: z.boolean().default(false),
  includeCottage: z.boolean().default(false),
  // Opt-in only — day trips (even multi-day ones where the tourist already
  // has lodging arranged) must not have accommodation cost auto-added.
  includeAccommodation: z.boolean().default(false),
  pace: z.enum(PACE_OPTIONS).default("BALANCED"),
  hasOwnVehicle: z.boolean().default(false),
  // Set when the tourist picked "Coming from Outside Naawan" -> "Major City"
  // on the Starting Location step — embeds that city's Travel Guide as the
  // itinerary's first entry. Omitted entirely for "Already in Naawan" or
  // "Other Location" (free-text city has no registered guide to embed).
  originCity: z.string().optional(),
})

export type TripDetailsInput = z.infer<typeof tripDetailsSchema>

export const themeSchema = z.object({
  theme: z.enum(ITINERARY_THEMES),
})

export type ThemeInput = z.infer<typeof themeSchema>

export const generateItinerarySchema = tripDetailsSchema.merge(themeSchema)
export type GenerateItineraryInput = z.infer<typeof generateItinerarySchema>

// Unified planner (#162). Route Order Preference (#265) replaced Save Money / Save Time; requests or
// saved plans that still send the old values read as Nearby First.
export const ROUTE_ORDERS = ["NEARBY_FIRST", "FARTHEST_FIRST"] as const
export const routeOrderSchema = z.preprocess((v) => (v === "SAVE_MONEY" || v === "SAVE_TIME" ? "NEARBY_FIRST" : v), z.enum(ROUTE_ORDERS))
/** @deprecated use ROUTE_ORDERS */
export const TRAVEL_PRIORITIES = ROUTE_ORDERS
export const planFromSpotsSchema = z.object({
  spotIds: z.array(z.string().min(1).max(40)).min(1, "Choose at least one tourist spot").max(30, "Choose up to 30 tourist spots"),
  tripDetails: generateItinerarySchema,
  priority: routeOrderSchema,
  /** The plan on screen being edited (guest allowance, #162) */
  editing: z.string().max(40).nullish(),
  /**
   * The tourist's own schedule from Trip Details (#216): days, order, arrival times and visit lengths.
   * When given, it is used as it is (no re-ordering); otherwise the route optimizer decides.
   */
  schedule: z.array(z.object({
    spotId: z.string().min(1).max(40),
    dayNumber: z.number().int().min(1).max(7),
    order: z.number().int().min(1),
    arrivalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    durationMinutes: z.number().int().min(15).max(600).optional(),
  })).max(30).optional(),
  /** The stay picked in Preferences for every night (#216) */
  accommodationId: z.string().max(40).nullish(),
  /** #317: the tourist's spots for each day (Day 1 first); the route order then only arranges each day */
  dayPicks: z.array(z.array(z.string().min(1).max(40)).max(4)).max(7).optional(),
})
/** Auto Set Schedule (#216): the spots spread over the days, with times, without making a plan */
export const autoScheduleSchema = z.object({
  spotIds: z.array(z.string().min(1).max(40)).min(1).max(30),
  tripDetails: generateItinerarySchema,
  priority: routeOrderSchema,
  /** Optimize My Route off: keep this order and only spread it over the days */
  optimize: z.boolean(),
  /** #317: the tourist's spots for each day (Day 1 first); the route order then only arranges each day */
  dayPicks: z.array(z.array(z.string().min(1).max(40)).max(4)).max(7).optional(),
})
// Ready-Made Itinerary (#243): the theme and the visitor's trip details (the rest are the theme defaults)
export const previewThemeSchema = z.object({
  theme: z.enum(ITINERARY_THEMES),
  tripDetails: z.object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    numberOfDays: z.number().int().min(1).max(7),
    adultCount: z.number().int().min(0).max(50), childCount: z.number().int().min(0).max(50), seniorCount: z.number().int().min(0).max(50),
    startingLocation: z.string().max(120), startingLat: z.number(), startingLng: z.number(),
    includeAccommodation: z.boolean(),
  }).partial().optional(),
  /** Route Order Preference (#265): the theme's destinations arranged from the Naawan Bus Terminal */
  priority: routeOrderSchema.optional(),
})

export const MEAL_SLOTS = ["Breakfast", "Lunch", "Dinner"] as const

// Re-prices and re-times a tourist-edited draft (after add/remove/reorder of
// stops, toggling a stop's activities, or swapping a meal/stay slot's pick)
// without re-running the AI selection algorithm or re-optimizing stop order
// — the tourist has already chosen the destinations and order, so this only
// recomputes route distance/time/fees and the resulting budget totals for
// that exact plan.
export const recalculateItinerarySchema = z.object({
  tripDetails: generateItinerarySchema,
  /** #407: re-planned from the planner (Personalize This Trip), so the start date is checked like a new plan */
  replan: z.boolean().optional(),
  arrangement: z
    .array(
      z.object({
        spotId: z.string().min(1),
        dayNumber: z.number().int().min(1),
        order: z.number().int().min(1),
        // Which of this stop's candidate activities the tourist checked.
        selectedActivityIds: z.array(z.string().min(1)).max(50).default([]),
        // The tip already shown for this stop, kept across edits.
        notes: z.string().max(2000).optional(),
        // Arrival time the tourist set with "Edit Time" (24h "HH:MM"); later entries cascade from it.
        arrivalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time").optional(),
        // Visit length the tourist set in Schedule & Visit Time (#216); otherwise the pace decides
        durationMinutes: z.number().int().min(15).max(600).optional(),
      })
    )
    .min(1, "At least one destination is required"),
  // The restaurant chosen for each meal slot (from that meal's candidates).
  mealSelections: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1),
        meal: z.enum(MEAL_SLOTS),
        diningId: z.string().min(1),
      })
    )
    .max(100)
    .default([]),
  // The accommodation chosen for each night (night N = after day N).
  accommodationSelections: z
    .array(
      z.object({
        afterDayNumber: z.number().int().min(1),
        accommodationId: z.string().min(1),
      })
    )
    .max(20)
    .default([]),
})
export type RecalculateItineraryInput = z.infer<typeof recalculateItinerarySchema>

export const savedMealSchema = z.object({
  dayNumber: z.number().int().min(1),
  order: z.number().int().min(1),
  meal: z.enum(MEAL_SLOTS),
  name: z.string().min(1).max(200),
  estimatedTime: z.string().max(20),
  cost: z.number().min(0),
  diningId: z.string().nullable(),
})

export const savedAccommodationSchema = z.object({
  afterDayNumber: z.number().int().min(1),
  name: z.string().min(1).max(200),
  roomTypeName: z.string().max(200).optional(),
  cost: z.number().min(0),
  accommodationId: z.string().nullable(),
})

