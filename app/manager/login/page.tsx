import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { isLiveAccount } from "@/lib/auth/live-account"
import { getDefaultRedirectForRole } from "@/lib/auth/permissions"
import type { UserRole } from "@/types/user"
import { AdminLoginForm } from "@/app/admin/login/admin-login-form"
import { StaffAuthLayout } from "@/app/admin/login/staff-auth-layout"
import { EndStaleSession } from "@/app/admin/login/end-stale-session"

export const metadata: Metadata = {
  title: "Manager Sign In",
  description: "Sign in to the LakbayNaawan Establishment Manager Portal.",
}

// The Manager Portal's sign-in page (#326): the link in the manager credentials email opens here
export default async function ManagerLoginPage() {
  const session = await auth()
  const role = session?.user?.role as UserRole | undefined
  const live = !!session?.user?.id && (await isLiveAccount(session.user.id))
  if ((role === "ADMIN" || role === "MANAGER") && live) redirect(getDefaultRedirectForRole(role))
  return (
    <StaffAuthLayout>
      {session?.user && !live && <EndStaleSession />}
      <AdminLoginForm portal="manager" />
    </StaffAuthLayout>
  )
}
