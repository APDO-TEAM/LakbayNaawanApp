import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { prisma } from "@/lib/db/prisma"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { User, ShieldCheck, Bell } from "lucide-react"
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
    <div className="space-y-5 max-w-2xl">
      <Card className="rounded-2xl border-stone-200" aria-label="Account Information">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-stone-900 flex items-center gap-2">
            <User className="h-4 w-4 text-stone-500" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between py-2 border-b border-stone-100">
            <span className="text-sm text-stone-500">Name</span>
            <span data-testid="account-name" className="text-sm font-semibold text-stone-900">{user.name ?? "—"}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-stone-100">
            <span className="text-sm text-stone-500">Email</span>
            <span data-testid="account-email" className="text-sm font-semibold text-stone-900">{user.email}</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-sm text-stone-500">Role</span>
            <Badge data-testid="account-role" variant="outline" className="rounded-full text-xs bg-sky-50 text-sky-700 border-sky-200">
              {user.role === "ADMIN" ? "Admin" : "Manager"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-stone-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-stone-500" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ChangePasswordForm />
          <Separator />
          <ChangeEmailForm currentEmail={user.email} />
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-stone-900 flex items-center gap-2">
            <Bell className="h-4 w-4 text-stone-500" />
            Notifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-stone-500">
            {panel === "admin"
              ? "You receive in-app notifications for new establishment applications, reviews and other activity across Naawan. View them in the "
              : "You receive in-app notifications for new visitor check-ins and negative feedback on your assigned destination. View them in the "}
            <a href={`/${panel}/notifications`} className="text-emerald-700 font-medium hover:underline">Notifications</a>{" "}
            section.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
