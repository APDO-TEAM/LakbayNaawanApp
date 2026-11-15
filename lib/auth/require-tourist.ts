import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"

/** Tourist Account pages (#177): signed-in TOURIST accounts only; staff go to their own portal. */
export async function requireTourist() {
  const session = await auth()
  if (!session?.user) redirect("/account/sign-in")
  if (session.user.status && session.user.status !== "ACTIVE") redirect("/account/sign-in?error=AccountSuspended")
  if (session.user.role === "ADMIN") redirect("/admin")
  if (session.user.role === "MANAGER") redirect("/manager")
  if (session.user.role !== "TOURIST") redirect("/account/sign-in")
  return session
}
