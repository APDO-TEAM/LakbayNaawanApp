import type { Metadata } from "next"
import { StaffAuthLayout } from "../login/staff-auth-layout"
import { ForgotPasswordForm } from "./forgot-password-form"

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset the password of a Tourism Officer or Establishment Manager account.",
}

// Forgot password for the staff portal (#191), on the same sunset and glass panel as the sign-in
export default function ForgotPasswordPage() {
  return (
    <StaffAuthLayout>
      <ForgotPasswordForm />
    </StaffAuthLayout>
  )
}
