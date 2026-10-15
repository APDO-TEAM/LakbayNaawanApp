import { z } from "zod"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"
import { DINING_MEALS } from "@/lib/validations/dining.schema"

// Self-service field subsets for manager-facing edit forms — deliberately
// narrower than the admin schemas (mirrors managerSpotUpdateSchema in
// feedback.schema.ts): structural/governance fields like name, slug,
// status/availability, featured, location pin, and manager assignment
// stay admin-only.
export const managerDiningUpdateSchema = z.object({
  shortDesc: z.string().min(2, "Short description is required").max(280, "Short description is too long (max 280 characters)").optional(),
  description: z.string().min(2, "Description is required").optional(),
  recommendedMeals: z.array(z.enum(DINING_MEALS)).min(1, "Select at least one recommended meal").optional(),
  priceMin: z.number().int().min(0, "Minimum price can't be negative").optional(),
  priceMax: z.number().int().min(0, "Maximum price can't be negative").optional(),
  contactPhone: z.string().max(30).optional().nullable(),
  website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  specialties: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  openingTime: z.string().optional().nullable(),
  closingTime: z.string().optional().nullable(),
  avgWaitMinutes: z.number().int().min(0, "Wait time can't be negative").optional().nullable(),
  tagIds: z.array(z.string()).optional(),
})

export type ManagerDiningUpdateInput = z.infer<typeof managerDiningUpdateSchema>

// Everything a manager may change about their own listing (Revision Report
// §18.9). Status, featured and manager assignment stay admin-only.
export const managerAccommodationUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120).optional(),
  accommodationType: z.union([z.literal(""), z.enum(ACCOMMODATION_TYPES)]).optional().nullable(),
  checkInTime: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time")]).optional().nullable(),
  checkOutTime: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time")]).optional().nullable(),
  address: z.string().min(2, "Address is required").optional(),
  barangay: z.string().optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  shortDesc: z.string().min(2, "Short description is required").max(280, "Short description is too long (max 280 characters)").optional(),
  description: z.string().min(2, "Description is required").optional(),
  contactPhone: z.string().max(30).optional().nullable(),
  contactEmail: z.union([z.literal(""), z.string().email()]).optional().nullable(),
  website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  amenityIds: z.array(z.string()).optional(),
})

export type ManagerAccommodationUpdateInput = z.infer<typeof managerAccommodationUpdateSchema>
