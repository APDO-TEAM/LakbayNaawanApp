import { hash } from "bcryptjs"
import { prisma } from "@/lib/db/prisma"
import { isUniqueViolation } from "@/lib/db/save-once"

// Tourist accounts (#177): ordinary User rows with the TOURIST role, separate from Admin and Manager accounts.

export async function createTouristAccount(data: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })
  if (existing) return { ok: false as const, error: "An account with this email already exists. Sign in instead." }
  try {
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, password: await hash(data.password, 12), role: "TOURIST", status: "ACTIVE" },
      select: { id: true },
    })
    return { ok: true as const, id: user.id }
  } catch (err) {
    // Submitted twice at once: the second one finds the first
    if (isUniqueViolation(err)) return { ok: false as const, error: "An account with this email already exists. Sign in instead." }
    throw err
  }
}

export async function getTouristProfile(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true, createdAt: true } })
}

export async function updateTouristProfile(userId: string, data: { name: string; phone: string | null }) {
  await prisma.user.update({ where: { id: userId }, data: { name: data.name, phone: data.phone } })
}
