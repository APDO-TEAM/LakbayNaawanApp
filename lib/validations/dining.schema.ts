import { z } from "zod"

export const DINING_MEALS = ["BREAKFAST", "LUNCH", "DINNER"] as const
export const DINING_AVAILABILITIES = ["AVAILABLE", "NOT_AVAILABLE"] as const

export const DINING_MEAL_LABELS: Record<typeof DINING_MEALS[number], string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
}

export const DINING_AVAILABILITY_LABELS: Record<typeof DINING_AVAILABILITIES[number], string> = {
  AVAILABLE: "Available",
  NOT_AVAILABLE: "Not Available",
}

// Defined as a plain object (not the refined version below) so
// `.partial()` can be used on it for update payloads — Zod v4 doesn't
// allow `.partial()` on a schema that carries a `.refine()`.
export const diningBaseSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters")
      .max(120)
      .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
    shortDesc: z
      .string()
      .min(2, "Short description is required")
      .max(280, "Short description is too long (max 280 characters)"),
    description: z.string().min(2, "Description is required"),
    address: z.string().min(2, "Address is required"),
    barangay: z.string().optional().nullable(),
    lat: z.number().min(-90).max(90).optional().nullable(),
    lng: z.number().min(-180).max(180).optional().nullable(),
    recommendedMeals: z.array(z.enum(DINING_MEALS)).min(1, "Select at least one recommended meal"),
    priceMin: z.number().int().min(0, "Minimum price can't be negative"),
    priceMax: z.number().int().min(0, "Maximum price can't be negative"),
    availability: z.enum(DINING_AVAILABILITIES).default("AVAILABLE"),
    featured: z.boolean().default(false),
    contactPhone: z.string().max(30).optional().nullable(),
    website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
    facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
    googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
    specialties: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    openingTime: z.string().optional().nullable(),
    closingTime: z.string().optional().nullable(),
    avgWaitMinutes: z.number().int().min(0, "Wait time can't be negative").optional().nullable(),
    tagIds: z.array(z.string()).default([]),
  })

export const diningSchema = diningBaseSchema.refine(
  (data) => data.priceMax >= data.priceMin,
  {
    message: "Maximum price must be at or above the minimum price",
    path: ["priceMax"],
  }
)

export type DiningInput = z.infer<typeof diningSchema>
