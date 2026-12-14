import { z } from "zod"

export const newPassword = z
  .string()
  .min(8, "New password must be at least 8 characters.")
  .max(128)
  .regex(/[A-Za-z]/, "New password must contain a letter.")
  .regex(/[0-9]/, "New password must contain a number.")

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "New passwords don't match.",
    path: ["confirmPassword"],
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  })

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>

export const requestEmailChangeSchema = z.object({
  newEmail: z.string().trim().toLowerCase().email("Enter a valid email address."),
  currentPassword: z.string().min(1, "Enter your current password."),
})

export const confirmEmailChangeSchema = z.object({
  newEmail: z.string().trim().toLowerCase().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code."),
})
