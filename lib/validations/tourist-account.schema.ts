import { z } from "zod"

const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128)
  .regex(/[A-Za-z]/, "Password must contain a letter.")
  .regex(/[0-9]/, "Password must contain a number.")

/** Create Account for tourists (#177). */
export const touristSignUpSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "Passwords don't match.", path: ["confirmPassword"] })

export type TouristSignUpInput = z.infer<typeof touristSignUpSchema>

export const touristSignInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
})

export type TouristSignInInput = z.infer<typeof touristSignInSchema>

/** My Profile: personal information (#177). */
export const touristProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\-\s()]*$/, "Use numbers only for the contact number.")
    .optional()
    .transform((v) => (v ? v : null)),
})

export type TouristProfileInput = z.input<typeof touristProfileSchema>
