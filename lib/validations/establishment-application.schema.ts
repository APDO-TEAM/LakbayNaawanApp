import { z } from "zod"
import { ACCOMMODATION_TYPES } from "@/lib/validations/accommodation.schema"

export const APPLICATION_ESTABLISHMENT_TYPES = ["DESTINATION", "DINING", "ACCOMMODATION"] as const

export const APPLICATION_ESTABLISHMENT_TYPE_LABELS: Record<typeof APPLICATION_ESTABLISHMENT_TYPES[number], string> = {
  DESTINATION: "Tourist Destination",
  DINING: "Dining Establishment",
  ACCOMMODATION: "Accommodation",
}

export const APPLICATION_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"] as const

// Mirrors the "Recommended For" meal options on the admin Dining form
// (lib/validations/dining.schema.ts) so applicants pick from the same set.
export const APPLICATION_DINING_MEALS = ["BREAKFAST", "LUNCH", "DINNER"] as const
export const APPLICATION_DINING_MEAL_LABELS: Record<typeof APPLICATION_DINING_MEALS[number], string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
}

const urlOrEmpty = z.union([z.literal(""), z.string().url("Enter a valid URL")]).optional()
const emailOrEmpty = z.union([z.literal(""), z.string().email("Enter a valid email address")]).optional()
const nonNegativeNumber = z.number().min(0, "Must be zero or more").optional()

// Only URLs our own upload action produced (the public image bucket) — an
// applicant can't point the listing at an arbitrary external image.
export const MAX_APPLICATION_PHOTOS = 8
const uploadedImageUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`), "Invalid photo URL")

// ─── Fields shared by every establishment type ───────────────────────────────
// These map 1:1 to columns that already exist on EstablishmentApplication
// (see prisma/schema.prisma) and are carried through to the created
// TouristSpot/DiningEstablishment/Accommodation row on approval.
const baseApplicationFields = {
  name: z.string().min(2, "Establishment name is required").max(120),
  description: z.string().min(10, "Please describe the establishment (at least 10 characters)"),
  shortDesc: z.string().max(280).optional(),
  address: z.string().min(5, "Address is required"),
  barangay: z.string().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  contactPhone: z.string().max(30).optional(),
  applicantName: z.string().min(2, "Your name is required").max(120),
  applicantEmail: z.string().email("Enter a valid email address"),
  applicantPhone: z.string().max(30).optional(),
  // Set server-side after the file upload succeeds — never trusted from the client.
  businessPermitKey: z.string().min(1, "Business permit upload is required"),
  photoUrls: z
    .array(uploadedImageUrl)
    .min(1, "Upload at least one photo of your establishment")
    .max(MAX_APPLICATION_PHOTOS, `Upload at most ${MAX_APPLICATION_PHOTOS} photos`),
}

// ─── Type-specific extra fields ──────────────────────────────────────────────
// These match the field set collected by the corresponding Admin "create"
// form (tourist-spot-form.tsx / dining-form.tsx / accommodation-form.tsx) so
// an applicant provides the same level of detail an admin would enter.
//
// NOTE: EstablishmentApplication has no dedicated columns for these yet (no
// adultFee/openingTime/amenities relation/etc. — those only exist on the
// TouristSpot/DiningEstablishment/Accommodation models themselves). Until a
// follow-up migration adds staging columns, createApplication() folds these
// into the application's `description` as a clearly labeled, human-readable
// section so nothing the applicant enters is lost — the reviewing admin sees
// everything, and it carries into the published listing's description. See
// the comment above composeDescription() in establishment-applications.service.ts.

export const destinationApplicationSchema = z.object({
  establishmentType: z.literal("DESTINATION"),
  ...baseApplicationFields,
  categoryId: z.string().optional(),
  amenityIds: z.array(z.string()).default([]),
  activityIds: z.array(z.string()).default([]),
  adultFee: nonNegativeNumber,
  childFee: nonNegativeNumber,
  seniorFee: nonNegativeNumber,
  openingTime: z.string().optional(),
  closingTime: z.string().optional(),
  contactEmail: emailOrEmpty,
  website: urlOrEmpty,
  facebookUrl: urlOrEmpty,
  googleMapsUrl: urlOrEmpty,
  safetyNotes: z.string().optional(),
  travelTips: z.string().optional(),
  rulesAndRegulations: z.string().optional(),
})

const diningApplicationBaseSchema = z.object({
  establishmentType: z.literal("DINING"),
  ...baseApplicationFields,
  recommendedMeals: z.array(z.enum(APPLICATION_DINING_MEALS)).default([]),
  tagIds: z.array(z.string()).default([]),
  priceMin: nonNegativeNumber,
  priceMax: nonNegativeNumber,
  openingTime: z.string().optional(),
  closingTime: z.string().optional(),
  avgWaitMinutes: z.number().int().min(0, "Must be zero or more").optional(),
  facebookUrl: urlOrEmpty,
  googleMapsUrl: urlOrEmpty,
  specialties: z.string().optional(),
  notes: z.string().optional(),
  menuPhotoUrls: z.array(uploadedImageUrl).max(MAX_APPLICATION_PHOTOS, `Upload at most ${MAX_APPLICATION_PHOTOS} menu photos`).default([]),
})

/** One row of the registration's Room Accommodations table (Revision Report v2 §6.2). */
export const applicationRoomSchema = z.object({
  category: z.string().trim().max(120).optional().default(""),
  name: z.string().trim().min(1, "Enter each room's name").max(120),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(200),
  pricePerNight: z.coerce.number().min(0, "Rate can't be negative").max(1_000_000),
})
export type ApplicationRoom = z.infer<typeof applicationRoomSchema>

export const accommodationApplicationSchema = z.object({
  establishmentType: z.literal("ACCOMMODATION"),
  ...baseApplicationFields,
  accommodationType: z.enum(ACCOMMODATION_TYPES, { message: "Choose the accommodation type" }),
  amenityIds: z.array(z.string()).default([]),
  rooms: z.array(applicationRoomSchema).max(30, "List at most 30 rooms").default([]),
  contactEmail: emailOrEmpty,
  website: urlOrEmpty,
  facebookUrl: urlOrEmpty,
  googleMapsUrl: urlOrEmpty,
})

export const establishmentApplicationSchema = z
  .discriminatedUnion("establishmentType", [
    destinationApplicationSchema,
    diningApplicationBaseSchema,
    accommodationApplicationSchema,
  ])
  .refine(
    (data) =>
      data.establishmentType !== "DINING" ||
      data.priceMin == null ||
      data.priceMax == null ||
      data.priceMax >= data.priceMin,
    { message: "Maximum price must be at or above the minimum price", path: ["priceMax"] }
  )

export type EstablishmentApplicationInput = z.infer<typeof establishmentApplicationSchema>
export type DestinationApplicationInput = z.infer<typeof destinationApplicationSchema>
export type DiningApplicationInput = z.infer<typeof diningApplicationBaseSchema>
export type AccommodationApplicationInput = z.infer<typeof accommodationApplicationSchema>

export const rejectApplicationSchema = z.object({
  reason: z.string().min(5, "Please provide a reason for rejection"),
})
