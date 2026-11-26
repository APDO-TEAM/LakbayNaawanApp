import { findProvince, isPhilippines } from "@/lib/constants/provinces"
import { z } from "zod"

/** Where a visitor checked in (Revision Report v3 §10). "BOTH" is one record for a place that is a tourist spot and an accommodation. */
export const VISIT_TYPES = ["TOURIST_SPOT", "ACCOMMODATION", "BOTH"] as const
export type VisitType = (typeof VISIT_TYPES)[number]
export const VISIT_TYPE_LABELS: Record<VisitType, string> = {
  TOURIST_SPOT: "Tourist Spot",
  ACCOMMODATION: "Accommodation",
  BOTH: "Both",
}
/** The choice a visitor sees when the place is both. */
export const VISIT_TYPE_CHOICES: Record<VisitType, { title: string; hint: string }> = {
  TOURIST_SPOT: { title: "Tourist Spot Visit", hint: "Day visitors, activities, sightseeing" },
  ACCOMMODATION: { title: "Accommodation Stay", hint: "Guests staying in a room, chalet or cottage" },
  BOTH: { title: "Both", hint: "Tourist spot visit + accommodation stay" },
}

export const visitorLogSchema = z.object({
  visitorName: z.string().min(2, "Group leader name is required").max(120),
  groupSize: z.number().int().min(1, "Group size must be at least 1").max(500),
  maleCount: z.number().int().min(0).max(500).default(0),
  femaleCount: z.number().int().min(0).max(500).default(0),
  residence: z.string().min(1, "Residence/origin is required").max(120),
  province: z.string().optional(),
  country: z.string().optional(),
  visitPurpose: z.string().optional(),
  notes: z.string().max(500).optional(),
  visitType: z.enum(VISIT_TYPES).optional(),
}).refine(
  (d) => d.maleCount + d.femaleCount <= d.groupSize,
  { message: "Male + female count cannot exceed group size", path: ["femaleCount"] }
).refine(
  // #324: visitors from the Philippines pick their province from the list
  (d) => !isPhilippines(d.country) || !!findProvince(d.province),
  { message: "Select your province from the list", path: ["province"] }
)

export type VisitorLogInput = z.infer<typeof visitorLogSchema>

export const qrParamsSchema = z.object({
  spot: z.string().min(1, "Spot ID is required"),
})
