import type { Metadata } from "next"
import { redirect } from "next/navigation"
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
  searchParams?: Promise<{ emailChanged?: string; reset?: string }>
}) {
  const params = await searchParams
  const emailChanged = params?.emailChanged === "1"
  const passwordReset = params?.reset === "1"
  const session = await auth()
  const role = session?.user?.role as UserRole | undefined
  if (role === "ADMIN" || role === "MANAGER") {
    redirect(getDefaultRedirectForRole(role))
  }

  // Two columns on a softly blurred sunset: Naawan branding | thin divider | the sign-in panel (#174, #191)
  return (
    <StaffAuthLayout>
      <AdminLoginForm notice={emailChanged ? "Your login email was changed. Sign in with your new email." : passwordReset ? "Your password was changed. Sign in with your new password." : undefined} />
    </StaffAuthLayout>
  )
}
