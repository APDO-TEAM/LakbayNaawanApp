import { requireAuth } from "@/lib/auth/require-auth"
import { redirect } from "next/navigation"
import type { UserRole } from "@/types/user"

export async function requireRole(...roles: UserRole[]) {
  const session = await requireAuth()
  const role = session.user.role as UserRole
  if (!roles.includes(role)) redirect("/unauthorized")
  return session
}
