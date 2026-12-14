import { z } from "zod"

export const diningTagSchema = z.object({
  name: z.string().min(2, "Name is required").max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  icon: z.string().optional(),
  isActive: z.boolean().default(true),
})

export type DiningTagInput = z.infer<typeof diningTagSchema>
