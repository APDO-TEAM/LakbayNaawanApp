import { redirect } from "next/navigation"
import { touristAuth } from "@/lib/auth/tourist-auth"

/**
 * Tourist Account pages (#177): the Tourist Account's own session only (#193). A staff session in the
 * same browser is a different session and never stands in for — or redirects — a tourist.
 */
export async function requireTourist() {
  const session = await touristAuth()
  if (!session?.user || session.user.role !== "TOURIST") redirect("/account/sign-in")
  if (session.user.status && session.user.status !== "ACTIVE") redirect("/account/sign-in?error=AccountSuspended")
  return session
}
