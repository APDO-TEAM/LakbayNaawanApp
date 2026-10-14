import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { getDefaultRedirectForRole } from "@/lib/auth/permissions"
import type { UserRole } from "@/types/user"
import { AdminLoginForm } from "./admin-login-form"

export const metadata: Metadata = {
  title: "Admin Sign In",
  description: "Sign in to the LakbayNaawan admin panel.",
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ emailChanged?: string }>
}) {
  const emailChanged = (await searchParams)?.emailChanged === "1"
  const session = await auth()
  const role = session?.user?.role as UserRole | undefined
  if (role === "ADMIN" || role === "MANAGER") {
    redirect(getDefaultRedirectForRole(role))
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 sm:py-16">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/naawan-cover.jpg')" }}
      />
      <div className="relative z-10 w-full flex flex-col items-center justify-center">
        <AdminLoginForm notice={emailChanged ? "Your login email was changed. Sign in with your new email." : undefined} />
      </div>
    </div>
  )
}
