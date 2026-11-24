import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { LockKeyhole, Mail, Settings } from "lucide-react"
import { ChangePasswordForm } from "@/components/features/manager/settings/change-password-form"
import { ChangeEmailForm } from "@/components/features/manager/settings/change-email-form"
import { SettingsCard } from "./settings-card"

/**
 * Account Settings (#299), the same for Admin and Manager: only Change Password and Change Login Email
 * (#280's design) for the signed-in account. Account details are on My Profile.
 */
export async function AccountSettings({ panel }: { panel: "admin" | "manager" }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/admin/login")
  if (session.user.role !== (panel === "admin" ? "ADMIN" : "MANAGER")) redirect(session.user.role === "ADMIN" ? "/admin" : "/manager")
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } })
  if (!user) redirect("/admin/login")

  return (
    <div className="max-w-3xl space-y-5">
      <PageTitle icon={Settings} title="Account Settings" description="Manage your account security and login credentials." />
      <SettingsCard icon={LockKeyhole} title="Change Password">
        <ChangePasswordForm />
      </SettingsCard>
      <SettingsCard icon={Mail} title="Change Login Email">
        <ChangeEmailForm currentEmail={user.email} />
      </SettingsCard>
    </div>
  )
}

export function PageTitle({ icon: Icon, title, description }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Icon className="h-7 w-7" /></span>
      <div>
        <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{title}</h1>
        <p className="text-sm text-stone-500 sm:text-base">{description}</p>
      </div>
    </div>
  )
}
