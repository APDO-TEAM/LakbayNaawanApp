import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"
import type { UserRole } from "@/types/user"
import { requireLiveAccount } from "@/lib/auth/live-account"

const ADMIN_ROLES: UserRole[] = ["ADMIN", "MANAGER"]

export async function requireAdmin() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = session.user.role as UserRole
  if (!ADMIN_ROLES.includes(role)) redirect("/unauthorized")
  if (role !== "ADMIN") redirect("/manager")
  await requireLiveAccount(session.user.id)
  return session
}

export async function requireAdminOrManager() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = session.user.role as UserRole
  if (!ADMIN_ROLES.includes(role)) redirect("/unauthorized")
  await requireLiveAccount(session.user.id)
  return session
}
