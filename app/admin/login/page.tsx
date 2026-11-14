import type { Metadata } from "next"
import Image from "next/image"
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

  // Two columns on a softly blurred sunset: Naawan branding | thin divider | the sign-in card (#174)
  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10 sm:py-16">
      {/* The sunset without the branding baked in, blurred; scaled up so the blur has no pale edges */}
      <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" className="scale-105 object-cover blur-[6px]" />
      <div className="absolute inset-0 bg-black/10" />
      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.15fr_auto_1fr] lg:gap-12">
        <div className="flex justify-center lg:justify-end">
          <Image src="/naawan-is-home.png" alt="Naawan is Home" width={1000} height={377} priority
            className="h-auto w-full max-w-[19rem] sm:max-w-md lg:max-w-[36rem] drop-shadow-[0_6px_18px_rgba(0,0,0,.35)]" />
        </div>
        <div aria-hidden className="hidden h-72 w-px bg-white/55 lg:block" />
        <AdminLoginForm notice={emailChanged ? "Your login email was changed. Sign in with your new email." : undefined} />
      </div>
    </div>
  )
}
