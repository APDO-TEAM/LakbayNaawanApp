import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getTouristSession } from "@/lib/auth/tourist-auth"
import { TouristAuthLayout } from "@/components/features/tourist/tourist-auth-layout"
import { TouristSignUpForm } from "@/components/features/tourist/tourist-sign-up-form"

export const metadata: Metadata = { title: "Create Account — Tourist Account" }

export default async function TouristSignUpPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const [session, { callbackUrl }] = await Promise.all([getTouristSession(), searchParams])
  // Only back to the account or the planner (e.g. Save Draft, #211)
  const back = callbackUrl && /^\/(account|itinerary)(\/|\?|$)/.test(callbackUrl) ? callbackUrl : undefined
  if (session) redirect(back ?? "/account")
  return (
    <TouristAuthLayout title="Create your Tourist Account" subtitle="Save your itineraries and favorite places in Naawan."
      footer={<p>Already have an account? <Link href={back ? `/account/sign-in?callbackUrl=${encodeURIComponent(back)}` : "/account/sign-in"} className="font-semibold text-emerald-700 hover:underline">Sign In</Link></p>}>
      <TouristSignUpForm callbackUrl={back} />
    </TouristAuthLayout>
  )
}
