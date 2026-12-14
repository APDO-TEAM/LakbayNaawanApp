import { describe, it, expect, vi } from "vitest"

// Icons are irrelevant here, and lucide resolves its own React copy under pnpm.
vi.mock("lucide-react", () => ({ AlertCircle: () => null, CheckCircle2: () => null, Info: () => null }))
import { renderToStaticMarkup } from "react-dom/server"
import { CredentialsEmailNotice } from "@/components/features/admin/shared/credentials-email-notice"
import type { EmailStatus } from "@/lib/services/email.service"

const base = { email: "manager@example.com", tempPassword: "Temp-1234" }
// Plain text of the rendered notice (static component — no DOM needed).
const text = (emailStatus: EmailStatus, emailError?: string) =>
  renderToStaticMarkup(<CredentialsEmailNotice {...base} emailStatus={emailStatus} emailError={emailError} />)
    .replace(/<br\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")

describe("CredentialsEmailNotice", () => {
  it("says it was sent to the manager (accepted, not claimed delivered) and hides the password", () => {
    const t = text("sent")
    expect(t).toContain("Login credentials sent to manager@example.com (accepted by the mail server).")
    expect(t).not.toContain("delivered")
    expect(t).not.toContain("Temp-1234")
  })

  it("says SMTP isn't set up — not a generic failure — when not configured", () => {
    const t = text("not-configured")
    expect(t).toContain("email isn't set up on the server yet")
    expect(t).toContain("The email settings (Resend or SMTP) are missing")
    expect(t).toContain("Temporary password: Temp-1234")
  })

  it("shows the SMTP error when sending failed", () => {
    const t = text("failed", "535 Authentication failed")
    expect(t).toContain("the credential email failed to send")
    expect(t).toContain("Error: 535 Authentication failed")
  })

  it("doesn't claim a failure when the admin turned the email off", () => {
    const t = text("not-requested")
    expect(t).toContain("No email was sent (you turned it off)")
    expect(t).not.toMatch(/failed|could not/i)
  })
})
