import type { Metadata } from "next"
import { AccountSettings } from "@/components/features/settings/account-settings"

export const metadata: Metadata = { title: "Account Settings" }

// The Admin's Account Settings (#299): Change Password and Change Login Email
export default function AdminAccountSettingsPage() {
  return <AccountSettings panel="admin" />
}
