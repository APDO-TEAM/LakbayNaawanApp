import { z } from "zod"

const MEAL_TYPES = ["BREAKFAST", "LUNCH", "DINNER", "ALL_DAY", "SNACKS"] as const
const DINING_STATUSES = ["ACTIVE", "INACTIVE", "TEMPORARILY_CLOSED"] as const

export const diningSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  shortDesc: z
    .string()
    .min(10, "Short description must be at least 10 characters")
    .max(280, "Short description is too long (max 280 characters)"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  address: z.string().min(5, "Address must be at least 5 characters"),
  barangay: z.string().optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  cuisineType: z.string().max(80).optional().nullable(),
  mealTypes: z.array(z.enum(MEAL_TYPES)).default([]).transform((v) => v ?? []),
  priceRangeMin: z.number().min(0).optional().nullable(),
  priceRangeMax: z.number().min(0).optional().nullable(),
  openingTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM format")
    .optional()
    .nullable(),
  closingTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM format")
    .optional()
    .nullable(),
  contactPhone: z.string().max(30).optional().nullable(),
  contactEmail: z.string().email("Enter a valid email").optional().nullable().or(z.literal("")),
  website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  specialties: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  status: z.enum(DINING_STATUSES).default("ACTIVE"),
  featured: z.boolean().default(false),
})

export type DiningInput = z.infer<typeof diningSchema>
