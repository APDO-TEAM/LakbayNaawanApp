import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { Badge } from "@/components/ui/badge"
import { User, ShieldCheck, Bell, LockKeyhole, Mail } from "lucide-react"
import { ChangePasswordForm } from "@/components/features/manager/settings/change-password-form"
import { ChangeEmailForm } from "@/components/features/manager/settings/change-email-form"

/**
 * The signed-in user's own account settings (#283), the same for Admin and Manager: their account
 * information read fresh from the database (never another user's, never a stale session copy), password
 * and login email. `panel` must match the user's role; the page's route guard already enforces it.
 */
export async function AccountSettings({ panel }: { panel: "admin" | "manager" }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/admin/login")
  if (session.user.role !== (panel === "admin" ? "ADMIN" : "MANAGER")) redirect(session.user.role === "ADMIN" ? "/admin" : "/manager")
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, email: true, role: true } })
  if (!user) redirect("/admin/login")

  return (
    <div className="max-w-3xl space-y-5">
      {/* Security Settings (#280): the reference design's header, then one card per setting */}
      <header className="relative overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><ShieldCheck className="h-7 w-7" /></span>
          <div>
            <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">Security Settings</h1>
            <p className="text-sm text-stone-500 sm:text-base">Manage your password and login email securely.</p>
          </div>
        </div>
      </header>

      <SettingsCard icon={User} title="Account Information">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div><dt className="text-xs text-stone-500">Name</dt><dd data-testid="account-name" className="text-sm font-semibold text-stone-900">{user.name ?? "—"}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-stone-500">Email</dt><dd data-testid="account-email" className="truncate text-sm font-semibold text-stone-900">{user.email}</dd></div>
          <div><dt className="text-xs text-stone-500">Role</dt><dd><Badge data-testid="account-role" variant="outline" className="rounded-full text-xs bg-sky-50 text-sky-700 border-sky-200">{user.role === "ADMIN" ? "Admin" : "Manager"}</Badge></dd></div>
        </dl>
      </SettingsCard>

      <SettingsCard icon={LockKeyhole} title="Change Password">
        <ChangePasswordForm />
      </SettingsCard>

      <SettingsCard icon={Mail} title="Change Login Email">
        <ChangeEmailForm currentEmail={user.email} />
      </SettingsCard>

      <SettingsCard icon={Bell} title="Notifications">
        <p className="text-sm text-stone-600">
          {panel === "admin"
            ? "You receive in-app notifications for new establishment applications, reviews and other activity across Naawan. View them in the "
            : "You receive in-app notifications for new visitor check-ins and negative feedback on your assigned destination. View them in the "}
          <a href={`/${panel}/notifications`} className="text-emerald-700 font-semibold hover:underline">Notifications</a>{" "}
          section.
        </p>
      </SettingsCard>
    </div>
  )
}

function SettingsCard({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-bold text-stone-900">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon className="h-5 w-5" /></span>
        {title}
      </h2>
      {children}
    </section>
  )
}
