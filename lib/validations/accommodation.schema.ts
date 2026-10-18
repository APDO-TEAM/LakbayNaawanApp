import { z } from "zod"

export const ACCOMMODATION_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const

// Stored values are unchanged; the labels follow Revision Report §18.1
// (Draft / Active / Inactive). Only "Active" (PUBLISHED) is public.
export const ACCOMMODATION_STATUS_LABELS: Record<typeof ACCOMMODATION_STATUSES[number], string> = {
  DRAFT: "Draft",
  PUBLISHED: "Active",
  ARCHIVED: "Inactive",
}

export const ACCOMMODATION_TYPES = [
  "Resort",
  "Beach Resort",
  "Hotel",
  "Inn",
  "Lodge",
  "Guesthouse",
  "Pension House",
  "Homestay",
  "Transient House",
] as const

export const ROOM_BED_TYPES = ["Single", "Double", "Queen", "King", "Twin", "Bunk", "Mixed"] as const

const timeOrEmpty = z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time")]).optional().nullable()

// Plain object (not refined) so `.partial()` can be used on it for update
// payloads — see the dining schema for why this split matters with Zod v4.
export const accommodationBaseSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120, "Name is too long"),
  // Generated from the name when omitted (Revision Report §18.1).
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens")
    .optional(),
  shortDesc: z.string().min(2, "Short description is required").max(280, "Short description is too long (max 280 characters)"),
  accommodationType: z.union([z.literal(""), z.enum(ACCOMMODATION_TYPES)]).optional().nullable(),
  checkInTime: timeOrEmpty,
  checkOutTime: timeOrEmpty,
  description: z.string().min(2, "Description is required"),
  address: z.string().min(2, "Address is required"),
  barangay: z.string().optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  status: z.enum(ACCOMMODATION_STATUSES).default("DRAFT"),
  featured: z.boolean().default(false),
  contactPhone: z.string().max(30).optional().nullable(),
  contactEmail: z.union([z.literal(""), z.string().email()]).optional().nullable(),
  website: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  facebookUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  googleMapsUrl: z.string().url("Enter a valid URL").optional().nullable().or(z.literal("")),
  amenityIds: z.array(z.string()).default([]),
  // Reassigns to a different existing manager — available in both create and
  // edit modes alongside the new-manager-creation fields below.
  managerId: z.string().nullable().optional(),
  // The tourist spot this accommodation belongs to (same place), if any.
  spotId: z.string().nullable().optional(),
  // New-manager account creation (mirrors the Tourist Spot "Add" form's
  // Manager Account section), offered alongside the "assign existing
  // manager" dropdown above rather than replacing it — an accommodation can
  // be created with no manager, an existing manager, or a brand-new one, so
  // these fields stay optional unlike the tourist-spot/dining forms.
  newManagerName: z.string().optional(),
  newManagerEmail: z.union([z.literal(""), z.string().email("Enter a valid email")]).optional(),
  newManagerPhone: z.string().optional(),
  sendManagerCredentials: z.boolean().default(true),
})

export const accommodationSchema = accommodationBaseSchema

export type AccommodationInput = z.infer<typeof accommodationSchema>

export const roomTypeSchema = z.object({
  name: z.string().min(2, "Room type name is required").max(120),
  category: z.string().trim().max(120).optional().nullable(),
  description: z.string().optional().nullable(),
  capacity: z.number().int().min(1, "Capacity must be at least 1").default(2),
  pricePerNight: z.number().min(0, "Price can't be negative"),
  isAvailable: z.boolean().default(true),
  bedCount: z.number().int().min(1, "At least 1 bed").max(20).optional().nullable(),
  bedType: z.union([z.literal(""), z.enum(ROOM_BED_TYPES)]).optional().nullable(),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  imageUrls: z.array(z.string().url()).max(12).default([]),
})

export type RoomTypeInput = z.infer<typeof roomTypeSchema>
