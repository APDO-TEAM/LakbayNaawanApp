import { AlertCircle, CheckCircle2, Info } from "lucide-react"
import type { EmailStatus } from "@/lib/services/email.service"

const MESSAGES: Record<Exclude<EmailStatus, "sent">, { title: string; detail?: string }> = {
  "not-configured": {
    title: "Manager account created, but email isn't set up on the server yet.",
    detail: "The email settings (Resend or SMTP) are missing, so no email was sent.",
  },
  failed: { title: "Manager account created, but the credential email failed to send." },
  "not-requested": { title: "Manager account created. No email was sent (you turned it off)." },
}

/** Result of creating a manager account: tells the admin exactly what happened to the credentials email. */
export function CredentialsEmailNotice({
  email,
  tempPassword,
  emailStatus,
  emailError,
  emailDelivery,
}: {
  email: string
  tempPassword: string
  emailStatus: EmailStatus
  emailError?: string
  emailDelivery?: "accepted" | "delivered"
}) {
  if (emailStatus === "sent") {
    return (
      <p className="text-sm text-emerald-800 font-medium flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        {credentialsSentText(email, emailDelivery)}
      </p>
    )
  }
  const msg = MESSAGES[emailStatus]
  const Icon = emailStatus === "not-requested" ? Info : AlertCircle
  return (
    <>
      <p className="text-sm text-amber-800 font-medium flex items-center gap-2">
        <Icon className="h-4 w-4 shrink-0" />
        {msg.title}
      </p>
      {msg.detail && <p className="text-xs text-amber-700">{msg.detail}</p>}
      {emailStatus === "failed" && emailError && (
        <p className="text-xs text-amber-700">Error: {emailError}</p>
      )}
      <p className="text-xs text-amber-700">Share these login details with the manager yourself:</p>
      <div className="rounded-lg bg-white border border-amber-200 px-3 py-2 text-xs font-mono text-stone-700">
        Email: {email}<br />
        Temporary password: {tempPassword}
      </div>
    </>
  )
}

/**
 * #356: says only what is known — "delivered" when the mail provider confirmed it, otherwise that the
 * mail server accepted it (which doesn't prove it reached the inbox).
 */
export function credentialsSentText(email: string, delivery?: "accepted" | "delivered") {
  return delivery === "delivered"
    ? `Login credentials delivered to ${email}.`
    : `Login credentials sent to ${email} (accepted by the mail server). Ask the manager to check their inbox and spam folder.`
}
