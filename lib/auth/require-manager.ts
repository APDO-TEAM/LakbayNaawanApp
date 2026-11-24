import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"
import type { UserRole } from "@/types/user"
import { requireLiveAccount } from "@/lib/auth/live-account"

export async function requireManager() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = session.user.role as UserRole
  if (role !== "ADMIN" && role !== "MANAGER") redirect("/unauthorized")
  await requireLiveAccount(session.user.id)
  return session
}
