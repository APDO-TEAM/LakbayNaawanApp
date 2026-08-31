import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"

export async function requireAuth() {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  return session
}
