import { z } from "zod"

export const APPLICATION_ESTABLISHMENT_TYPES = ["DESTINATION", "DINING", "ACCOMMODATION"] as const

export const APPLICATION_ESTABLISHMENT_TYPE_LABELS: Record<typeof APPLICATION_ESTABLISHMENT_TYPES[number], string> = {
  DESTINATION: "Tourist Destination",
  DINING: "Dining Establishment",
  ACCOMMODATION: "Accommodation",
}

export const APPLICATION_STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"] as const

export const establishmentApplicationSchema = z.object({
  establishmentType: z.enum(APPLICATION_ESTABLISHMENT_TYPES),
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
})

export type EstablishmentApplicationInput = z.infer<typeof establishmentApplicationSchema>

export const rejectApplicationSchema = z.object({
  reason: z.string().min(5, "Please provide a reason for rejection"),
})
