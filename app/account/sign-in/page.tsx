import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { TouristAuthLayout } from "@/components/features/tourist/tourist-auth-layout"
import { TouristSignInForm } from "@/components/features/tourist/tourist-sign-in-form"

export const metadata: Metadata = { title: "Sign In — Tourist Account" }

export default async function TouristSignInPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; created?: string; error?: string }> }) {
  const [session, params] = await Promise.all([auth(), searchParams])
  if (session?.user?.role === "TOURIST") redirect("/account")
  const notice = params.created ? "Your account was created. Please sign in." : params.error === "AccountSuspended" ? "This account is not active. Please contact the Naawan Tourism Office." : undefined
  return (
    <TouristAuthLayout title="Welcome back, Traveler!" subtitle="Sign in to see your plans, saved places and trips."
      footer={<p>New to LakbayNaawan? <Link href="/account/sign-up" className="font-semibold text-emerald-700 hover:underline">Create Account</Link></p>}>
      <TouristSignInForm callbackUrl={params.callbackUrl} notice={notice} />
    </TouristAuthLayout>
  )
}
