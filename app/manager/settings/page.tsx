import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AccountSettings } from "@/components/features/settings/account-settings"

export const metadata: Metadata = { title: "Settings" }

export default function ManagerSettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Your account information and preferences." />
      <AccountSettings panel="manager" />
    </div>
  )
}
