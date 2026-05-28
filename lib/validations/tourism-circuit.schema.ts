import { z } from "zod"

export const tourismCircuitSchema = z.object({
  name: z.string().min(2, "Name is required").max(100),
  slug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#10b981"),
  isPublished: z.boolean().default(false),
})

export const circuitStopSchema = z.object({
  circuitId: z.string().min(1),
  stops: z.array(
    z.object({
      spotId: z.string().min(1),
      sequence: z.number().int().positive(),
      notes: z.string().optional(),
    })
  ),
})

export type TourismCircuitInput = z.infer<typeof tourismCircuitSchema>
export type CircuitStopInput = z.infer<typeof circuitStopSchema>
