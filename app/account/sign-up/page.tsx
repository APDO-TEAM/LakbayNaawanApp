import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getTouristSession } from "@/lib/auth/tourist-auth"
import { TouristAuthLayout } from "@/components/features/tourist/tourist-auth-layout"
import { TouristSignUpForm } from "@/components/features/tourist/tourist-sign-up-form"

export const metadata: Metadata = { title: "Create Account — Tourist Account" }

export default async function TouristSignUpPage() {
  const session = await getTouristSession()
  if (session) redirect("/account")
  return (
    <TouristAuthLayout title="Create your Tourist Account" subtitle="Save your itineraries and favorite places in Naawan."
      footer={<p>Already have an account? <Link href="/account/sign-in" className="font-semibold text-emerald-700 hover:underline">Sign In</Link></p>}>
      <TouristSignUpForm />
    </TouristAuthLayout>
  )
}
