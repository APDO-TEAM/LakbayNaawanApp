import { z } from "zod"

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Auth
  NEXTAUTH_SECRET: z.string().min(16, "NEXTAUTH_SECRET must be at least 16 characters"),
  NEXTAUTH_URL: z.string().url().optional(),

  // App
  NEXT_PUBLIC_APP_URL: z.string().min(1).default("http://localhost:3000"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Optional: Google OAuth
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Optional: Cloudinary image hosting
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
})

function validateEnv() {
  const result = envSchema.safeParse(process.env)

  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n")

    const message = `\n❌ Invalid environment variables:\n${formatted}\n`

    if (process.env.NODE_ENV === "test") {
      // Don't crash tests for missing env
      return envSchema.parse({ ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? "test", NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? "test-secret-for-tests-only" })
    }

    throw new Error(message)
  }

  return result.data
}

export const env = validateEnv()
