import type { Metadata } from "next"
import { auth } from "@/lib/auth/auth"
import { PageHeader } from "@/components/shared/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { User, ShieldCheck, Bell } from "lucide-react"
import { ChangePasswordForm } from "@/components/features/manager/settings/change-password-form"
import { ChangeEmailForm } from "@/components/features/manager/settings/change-email-form"

export const metadata: Metadata = { title: "Settings" }

export default async function ManagerSettingsPage() {
  const session = await auth()
  const user = session?.user

  return (
    <div>
      <PageHeader title="Settings" description="Your account information and preferences." />

      <div className="space-y-5 max-w-2xl">
        {/* Account info */}
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-stone-900 flex items-center gap-2">
              <User className="h-4 w-4 text-stone-500" />
              Account Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-stone-100">
              <span className="text-sm text-stone-500">Name</span>
              <span className="text-sm font-semibold text-stone-900">{user?.name ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-stone-100">
              <span className="text-sm text-stone-500">Email</span>
              <span className="text-sm font-semibold text-stone-900">{user?.email ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-stone-500">Role</span>
              <Badge variant="outline" className="rounded-full text-xs bg-sky-50 text-sky-700 border-sky-200">
                {user?.role ?? "MANAGER"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Security */}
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
            <ChangeEmailForm currentEmail={user?.email ?? ""} />
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-stone-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-stone-500" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-stone-500">
              You receive in-app notifications for new visitor check-ins and negative feedback on your assigned destination. View them in the{" "}
              <a href="/manager/notifications" className="text-emerald-700 font-medium hover:underline">Notifications</a>{" "}
              section.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
