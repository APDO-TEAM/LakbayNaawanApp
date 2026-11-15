import type { Metadata } from "next"
import { User } from "lucide-react"
import { requireTourist } from "@/lib/auth/require-tourist"
import { getTouristProfile } from "@/lib/services/tourist-account.service"
import { AccountPageHeader } from "@/components/features/tourist/account-ui"
import { TouristProfileForm } from "@/components/features/tourist/profile-form"
import { ChangePasswordForm } from "@/components/features/manager/settings/change-password-form"
import { changeTouristPasswordAction } from "@/app/account/actions"

export const metadata: Metadata = { title: "My Profile — Tourist Account" }

// Account details, personal information and password (#177 §10)
export default async function TouristProfilePage() {
  const session = await requireTourist()
  const profile = await getTouristProfile(session.user.id)
  const name = profile?.name ?? ""
  const initials = (name || profile?.email || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()
  return (
    <div>
      <AccountPageHeader icon={User} title="My Profile" description="Manage your account information." />
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <section aria-label="Account" className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800">{initials}</span>
          <p className="mt-3 text-lg font-bold text-stone-900">{name || "Traveler"}</p>
          <p className="text-sm text-stone-500">Tourist Account</p>
          <dl className="mt-4 w-full space-y-1 text-left text-sm">
            <div><dt className="text-xs text-stone-500">Email</dt><dd className="break-all font-medium text-stone-800">{profile?.email}</dd></div>
            <div><dt className="text-xs text-stone-500">Member since</dt><dd className="font-medium text-stone-800">{profile?.createdAt.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })}</dd></div>
          </dl>
        </section>
        <div className="space-y-5">
          <section aria-label="Account Information" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-4 font-bold text-stone-900">Account Information</h2>
            <TouristProfileForm defaults={{ name, phone: profile?.phone ?? "" }} />
          </section>
          <section aria-label="Password" className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
            <ChangePasswordForm action={changeTouristPasswordAction} />
          </section>
        </div>
      </div>
    </div>
  )
}
