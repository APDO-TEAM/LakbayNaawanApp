import type { Metadata } from "next"
import { AccountSettings } from "@/components/features/settings/account-settings"

export const metadata: Metadata = { title: "Account Settings" }

export default function ManagerSettingsPage() {
  return <AccountSettings panel="manager" />
}
