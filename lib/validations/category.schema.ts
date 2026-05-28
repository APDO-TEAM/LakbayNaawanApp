import { z } from "zod"

export const categorySchema = z.object({
  name: z.string().min(2, "Name is required").max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color").default("#10b981"),
  isActive: z.boolean().default(true),
})

export type CategoryInput = z.infer<typeof categorySchema>
