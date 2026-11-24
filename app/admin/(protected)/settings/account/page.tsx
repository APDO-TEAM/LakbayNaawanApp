import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AccountSettings } from "@/components/features/settings/account-settings"

export const metadata: Metadata = { title: "My Account" }

// The Admin's own account (#283): the same account settings a Manager has, for the signed-in Admin
export default function AdminAccountSettingsPage() {
  return (
    <div>
      <PageHeader title="My Account" description="Your account information and preferences." />
      <AccountSettings panel="admin" />
    </div>
  )
}
