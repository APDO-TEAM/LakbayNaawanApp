import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"
import { requireLiveAccount } from "@/lib/auth/live-account"

export async function requireAuth() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  await requireLiveAccount(session.user.id)
  return session
}
