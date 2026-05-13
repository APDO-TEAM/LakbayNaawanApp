import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"

export async function getCurrentUser() {
  const session = await auth()
  if (!session?.user?.id) return null
  return session.user
}

export async function getCurrentUserFull() {
  const session = await auth()
  if (!session?.user?.id) return null

  return prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      status: true,
      phone: true,
      bio: true,
      createdAt: true,
    },
  })
}
