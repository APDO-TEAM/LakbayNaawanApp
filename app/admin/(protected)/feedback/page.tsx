import { permanentRedirect } from "next/navigation"

// Establishment reviews are managed by each establishment's manager (#165); the admin's
// feedback page is Naawan Tourism Feedback.
export default function OldAdminReviewsRedirect() {
  permanentRedirect("/admin/tourism-feedback")
}
