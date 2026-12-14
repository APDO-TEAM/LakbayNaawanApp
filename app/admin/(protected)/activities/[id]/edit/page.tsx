import { redirect } from "next/navigation"

// Things to Do categories were removed (#246): managers add their own activities; the Admin reviews them
export default function EditActivityCategoryRedirect() {
  redirect("/admin/activities")
}
