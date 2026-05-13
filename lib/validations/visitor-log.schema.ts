import { z } from "zod"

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
}).refine(
  (d) => d.maleCount + d.femaleCount <= d.groupSize,
  { message: "Male + female count cannot exceed group size", path: ["femaleCount"] }
)

export type VisitorLogInput = z.infer<typeof visitorLogSchema>

export const qrParamsSchema = z.object({
  spot: z.string().min(1, "Spot ID is required"),
})
