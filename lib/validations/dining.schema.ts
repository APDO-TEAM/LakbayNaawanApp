import { z } from "zod"

export const DINING_CATEGORIES = ["BREAKFAST", "LUNCH", "DINNER", "ALL_DAY"] as const
export const DINING_PRICE_RANGES = ["BUDGET", "MID", "HIGH"] as const
export const DINING_AVAILABILITIES = ["AVAILABLE", "NOT_AVAILABLE"] as const

export const DINING_CATEGORY_LABELS: Record<typeof DINING_CATEGORIES[number], string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  ALL_DAY: "All Day",
}

export const DINING_PRICE_LABELS: Record<typeof DINING_PRICE_RANGES[number], string> = {
  BUDGET: "Budget",
  MID: "Mid-range",
  HIGH: "High-end",
}

export const DINING_AVAILABILITY_LABELS: Record<typeof DINING_AVAILABILITIES[number], string> = {
  AVAILABLE: "Available",
  NOT_AVAILABLE: "Not Available",
}

export const diningSchema = z.object({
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
  category: z.enum(DINING_CATEGORIES).default("ALL_DAY"),
  priceRange: z.enum(DINING_PRICE_RANGES).default("BUDGET"),
  availability: z.enum(DINING_AVAILABILITIES).default("AVAILABLE"),
  featured: z.boolean().default(false),
  contactPhone: z.string().max(30).optional().nullable(),
  website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  specialties: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

export type DiningInput = z.infer<typeof diningSchema>
