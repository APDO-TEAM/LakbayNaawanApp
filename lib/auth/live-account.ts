import { cache } from "react"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/db/prisma"

/** Where a session whose account was deleted or deactivated is sent: the sign-in page, which ends that session. */
export const ACCOUNT_REMOVED_PATH = "/admin/login?removed=1"

/**
 * Sessions are signed tokens, so a deleted or deactivated account (#285) would otherwise keep working until it
 * expires. Every protected page and action checks the account is still there and active.
 */
export async function requireLiveAccount(userId: string | undefined) {
  if (!userId) redirect("/admin/login")
  if (!(await isLiveAccount(userId))) redirect(ACCOUNT_REMOVED_PATH)
}

/** Whether the account still exists and is active (once per request, however many guards ask). */
export const isLiveAccount = cache(async (userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } })
  return !!user && user.status === "ACTIVE"
})
