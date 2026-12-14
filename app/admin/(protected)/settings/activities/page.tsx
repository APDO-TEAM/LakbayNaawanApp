import { redirect } from "next/navigation"

// Activities are managed in one place — Admin → Activities (the official
// list destinations pick from). This older tag screen edited the same rows.
export default function SettingsActivitiesRedirect() {
  redirect("/admin/activities")
}
