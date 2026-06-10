import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"
import type { UserRole } from "@/types/user"

const ADMIN_ROLES: UserRole[] = ["ADMIN", "MANAGER"]

export async function requireAdmin() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = session.user.role as UserRole
  if (!ADMIN_ROLES.includes(role)) redirect("/unauthorized")
  if (role !== "ADMIN") redirect("/manager")
  return session
}

export async function requireAdminOrManager() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = session.user.role as UserRole
  if (!ADMIN_ROLES.includes(role)) redirect("/unauthorized")
  return session
}
