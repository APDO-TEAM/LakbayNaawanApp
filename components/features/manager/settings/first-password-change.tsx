import { KeyRound } from "lucide-react"
import { StaffAuthLayout } from "@/app/admin/login/staff-auth-layout"
import { FirstPasswordForm } from "./first-password-form"

/** #326: shown instead of the Manager Portal until a manager on a temporary password sets their own. */
export function FirstPasswordChange({ name }: { name: string }) {
  return (
    <StaffAuthLayout>
      <div className="w-full max-w-md rounded-3xl border border-white/70 bg-white/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><KeyRound className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-extrabold text-emerald-950 sm:text-3xl">Set your new password</h1>
        <p className="mt-1 text-sm text-stone-700">Welcome, {name}. You signed in with a temporary password. Please set your own password to continue to the Manager Portal.</p>
        <div className="mt-5"><FirstPasswordForm /></div>
      </div>
    </StaffAuthLayout>
  )
}
