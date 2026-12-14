import type { Metadata } from "next"
import { MyProfile } from "@/components/features/settings/my-profile"

export const metadata: Metadata = { title: "My Profile" }

// My Profile (#299): the signed-in Admin's account details, read-only
export default function AdminProfilePage() {
  return <MyProfile panel="admin" />
}
