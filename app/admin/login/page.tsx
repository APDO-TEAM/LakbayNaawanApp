import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { isLiveAccount } from "@/lib/auth/live-account"
import { EndStaleSession } from "./end-stale-session"
import { auth } from "@/lib/auth/auth"
import { getDefaultRedirectForRole } from "@/lib/auth/permissions"
import type { UserRole } from "@/types/user"
import { AdminLoginForm } from "./admin-login-form"
import { StaffAuthLayout } from "./staff-auth-layout"

export const metadata: Metadata = {
  title: "Admin Sign In",
  description: "Sign in to the LakbayNaawan admin panel.",
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ emailChanged?: string; reset?: string; removed?: string }>
}) {
  const params = await searchParams
  const emailChanged = params?.emailChanged === "1"
  const passwordReset = params?.reset === "1"
  const removed = params?.removed === "1"
  const session = await auth()
  const role = session?.user?.role as UserRole | undefined
  // A session whose account was deleted or deactivated (#285) stays here and is ended by the page
  const live = !!session?.user?.id && (await isLiveAccount(session.user.id))
  if ((role === "ADMIN" || role === "MANAGER") && live) {
    redirect(getDefaultRedirectForRole(role))
  }

  // Two columns on a softly blurred sunset: Naawan branding | thin divider | the sign-in panel (#174, #191)
  return (
    <StaffAuthLayout>
      {session?.user && !live && <EndStaleSession />}
      <AdminLoginForm notice={removed ? "Your account is no longer active. Contact the Naawan Tourism Office if you need access." : emailChanged ? "Your login email was changed. Sign in with your new email." : passwordReset ? "Your password was changed. Sign in with your new password." : undefined} />
    </StaffAuthLayout>
  )
}
