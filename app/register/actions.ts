"use server"

import bcrypt from "bcryptjs"
import { prisma } from "@/lib/db/prisma"
import { registerSchema } from "@/lib/validations/auth.schema"

type RegisterResult =
  | { success: true }
  | { success: false; error: string; field?: string }

export async function registerAction(formData: unknown): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(formData)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    return {
      success: false,
      error: first.message,
      field: first.path[0] as string | undefined,
    }
  }

  const { name, email, password } = parsed.data

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  if (existing) {
    return { success: false, error: "An account with this email already exists.", field: "email" }
  }

  const hashedPassword = await bcrypt.hash(password, 12)

  await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: "TOURIST",
      status: "ACTIVE",
    },
  })

  return { success: true }
}
