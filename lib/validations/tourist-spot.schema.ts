import { z } from "zod"
import { ITINERARY_THEMES } from "@/lib/validations/itinerary.schema"

const urlOrEmpty = z.union([z.literal(""), z.string().url("Must be a valid URL")])

export const touristSpotSchema = z.object({
  name: z.string().min(2, "Name is required").max(120),
  slug: z
    .string()
    .min(2, "Slug is required")
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  shortDesc: z.string().min(10, "Short description is required").max(280),
  description: z.string().min(10, "Description is required"),
  address: z.string().min(5, "Address is required"),
  barangay: z.string().optional(),
  lat: z
    .number({ error: "Latitude must be a number" })
    .min(-90)
    .max(90),
  lng: z
    .number({ error: "Longitude must be a number" })
    .min(-180)
    .max(180),
  categoryId: z.string().min(1, "Category is required"),
  amenityIds: z.array(z.string()).default([]),
  activityIds: z.array(z.string()).default([]),
  // Links existing DiningEstablishment records to this destination rather
  // than creating new ones per spot, so the same restaurant can appear on
  // multiple destination pages without duplication.
  diningIds: z.array(z.string()).default([]),
  // Explicit AI-theme tags — a spot can belong to more than one theme.
  themes: z.array(z.enum(ITINERARY_THEMES)).default([]),
  adultFee: z.number().min(0).optional(),
  childFee: z.number().min(0).optional(),
  seniorFee: z.number().min(0).optional(),
  openingTime: z.string().optional(),
  closingTime: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.union([z.literal(""), z.string().email()]).optional(),
  website: urlOrEmpty.optional(),
  facebookUrl: urlOrEmpty.optional(),
  googleMapsUrl: urlOrEmpty.optional(),
  safetyNotes: z.string().optional(),
  travelTips: z.string().optional(),
  rulesAndRegulations: z.string().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  featured: z.boolean().default(false),
  // Only used when editing an existing spot (reassigning its manager) — the
  // create form always creates a brand-new manager account instead.
  managerId: z.string().nullable().optional(),
  // New-manager account creation (Add Tourist Spot wizard's Manager Account
  // step) — required on create, since creating a tourist spot always creates
  // its manager account directly. Not sent when editing (edit reassigns via
  // managerId instead), so left as a plain required-email rule here; the
  // partial() schema used for updates makes it optional again.
  newManagerName: z.string().optional(),
  newManagerEmail: z.string().min(1, "Manager email is required").email("Enter a valid email"),
  newManagerPhone: z.string().optional(),
  sendManagerCredentials: z.boolean().default(true),
})

export type TouristSpotInput = z.infer<typeof touristSpotSchema>

export const touristSpotUpdateSchema = touristSpotSchema.partial().extend({
  id: z.string().min(1),
})
export type TouristSpotUpdateInput = z.infer<typeof touristSpotUpdateSchema>
