import type { Metadata } from "next"
import { AccountSettings } from "@/components/features/settings/account-settings"

export const metadata: Metadata = { title: "Security Settings" }

// The Admin's own account (#283), with the same Security Settings as a Manager (#280)
export default function AdminAccountSettingsPage() {
  return <AccountSettings panel="admin" />
}
