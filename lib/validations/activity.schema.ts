import { z } from "zod"

export const activitySchema = z.object({
  name: z.string().min(2, "Name is required").max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  icon: z.string().optional(),
  isActive: z.boolean().default(true),
})

export type ActivityInput = z.infer<typeof activitySchema>

// An official activity created by the Tourism Admin (Revision Report §17.1):
// only what is common to every place offering it. Where it's offered, with
// what photo and description, is an ActivityOffering added by managers.
// The slug is generated from the name on the server.
export const activityListingSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  icon: z.string().optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  coverImage: z.string().url().optional().nullable(),
  isActive: z.boolean().default(true),
})

export type ActivityListingInput = z.infer<typeof activityListingSchema>
