import nodemailer from "nodemailer"

function getTransport() {
  const host = process.env.SMTP_HOST
  if (!host) return null

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  })
}

const FROM_ADDRESS = process.env.SMTP_FROM ?? "LakbayNaawan <noreply@lakbaynaawan.ph>"

/**
 * Outcome of an email attempt, so the admin UI can say *why* an email didn't
 * arrive. "not-requested" is never returned here — callers use it when the
 * admin unticked "send credentials".
 */
export type EmailStatus = "sent" | "not-configured" | "failed" | "not-requested"
export type EmailResult = {
  sent: boolean
  status: EmailStatus
  error?: string
  /**
   * #356: what is known about delivery. "accepted" = the mail server took it for delivery (not proof it
   * reached the inbox); "delivered" = the provider confirmed delivery to the recipient's mail server.
   */
  delivery?: "accepted" | "delivered"
  /** The address it was sent to */
  to?: string
}

type Mail = { to: string; subject: string; text: string; html: string }

/**
 * Sends through Resend's API (#279) when RESEND_API_KEY is set. Without a verified domain Resend only
 * delivers to the account owner's address, which is the Manager credentials recipient, so the sender
 * defaults to Resend's own onboarding address.
 */
async function deliverViaResend(mail: Mail, what: string, key: string): Promise<EmailResult> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.RESEND_FROM || "LakbayNaawan <onboarding@resend.dev>", to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
    })
    if (res.ok) return { sent: true, status: "sent" }
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    const error = body.message ?? `Resend responded ${res.status}`
    console.error(`[email] Resend failed to send ${what} to ${mail.to}:`, error)
    return { sent: false, status: "failed", error }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    console.error(`[email] Resend failed to send ${what} to ${mail.to}:`, error)
    return { sent: false, status: "failed", error }
  }
}

const BREVO_FAILED: Record<string, string> = {
  hardBounces: "the address doesn't exist or refused the email (hard bounce)",
  softBounces: "the recipient's mail server temporarily refused it (soft bounce)",
  blocked: "Brevo blocked it (the address is on its block list)",
  invalid: "the address is invalid",
  error: "Brevo could not send it (check that the sender address is verified in Brevo)",
  spam: "the recipient marked it as spam",
}

/**
 * #356: with BREVO_API_KEY set, emails go through Brevo's API, which reports what really happened:
 * after sending, its event log is checked for a few seconds — delivered to the recipient's mail server,
 * or bounced / blocked / rejected (reported as failed with the reason). No answer yet = accepted only.
 */
async function deliverViaBrevo(mail: Mail, what: string, key: string): Promise<EmailResult> {
  const from = FROM_ADDRESS.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  const sender = from ? { name: from[1] || "LakbayNaawan", email: from[2] } : { name: "LakbayNaawan", email: FROM_ADDRESS }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text, htmlContent: mail.html }),
    })
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string }
    if (!res.ok || !body.messageId) {
      const error = body.message ?? `Brevo responded ${res.status}`
      console.error(`[email] Brevo failed to send ${what} to ${mail.to}:`, error)
      return { sent: false, status: "failed", error, to: mail.to }
    }
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 1500))
      const ev = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?messageId=${encodeURIComponent(body.messageId)}&limit=20&sort=desc`, { headers: { "api-key": key, accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})) as { events?: { event: string; reason?: string }[] }
      const events = ev.events ?? []
      const bad = events.find((e) => e.event in BREVO_FAILED)
      if (bad) {
        const error = `Not delivered: ${BREVO_FAILED[bad.event]}${bad.reason ? ` — ${bad.reason}` : ""}`
        console.error(`[email] ${what} to ${mail.to}:`, error)
        return { sent: false, status: "failed", error, to: mail.to }
      }
      if (events.some((e) => e.event === "delivered")) return { sent: true, status: "sent", delivery: "delivered", to: mail.to }
    }
    return { sent: true, status: "sent", delivery: "accepted", to: mail.to }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    console.error(`[email] Brevo failed to send ${what} to ${mail.to}:`, error)
    return { sent: false, status: "failed", error, to: mail.to }
  }
}

async function deliver(mail: Mail, what: string, opts: { preferResend?: boolean } = {}): Promise<EmailResult> {
  const resendKey = process.env.RESEND_API_KEY?.trim()
  if (opts.preferResend && resendKey) return deliverViaResend(mail, what, resendKey)
  const brevoKey = process.env.BREVO_API_KEY?.trim()
  if (brevoKey) return deliverViaBrevo(mail, what, brevoKey)
  const transport = getTransport()
  if (!transport) {
    // No SMTP configured — a missing mail server mustn't block creating the
    // account or listing, so report it instead of throwing.
    console.warn(`[email] SMTP not configured — would have emailed ${what} to ${mail.to}`)
    return { sent: false, status: "not-configured" }
  }
  try {
    const info = await transport.sendMail({ from: FROM_ADDRESS, ...mail })
    // #356: a recipient the server refused is a failure, not "sent"
    if (info.rejected?.length || !info.accepted?.length) {
      const error = `The mail server refused ${mail.to}${info.response ? ` (${info.response})` : ""}`
      console.error(`[email] ${what}:`, error)
      return { sent: false, status: "failed", error, to: mail.to }
    }
    return { sent: true, status: "sent", delivery: "accepted", to: mail.to }
  } catch (err) {
    // The account/listing is already saved at this point, so a delivery
    // failure is reported back rather than surfacing as an unhandled error.
    const error = err instanceof Error ? err.message : String(err)
    console.error(`[email] Failed to send ${what} to ${mail.to}:`, error)
    return { sent: false, status: "failed", error }
  }
}

const ESTABLISHMENT_TYPE_LABELS: Record<string, string> = {
  DESTINATION: "Tourist Spot",
  DINING: "Dining Establishment",
  ACCOMMODATION: "Accommodation",
}

/**
 * Manager account credentials (new accounts and regenerated passwords), sent to the manager's own
 * registered email (#356) with the login email, temporary password and assigned establishment.
 */
export async function sendManagerCredentialsEmail(params: {
  /** The manager's registered login email (unchanged; shown in the email) */
  to: string
  name: string
  tempPassword: string
  spotName: string
  /** DESTINATION | DINING | ACCOMMODATION — shown so it's clear what was assigned. */
  establishmentType?: string
  address?: string | null
}): Promise<EmailResult> {
  // #326: managers sign in at the Manager Portal
  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/manager/login`
  const typeLabel = params.establishmentType ? ESTABLISHMENT_TYPE_LABELS[params.establishmentType] ?? params.establishmentType : null
  const assignedLines = [
    `Establishment: ${params.spotName}`,
    typeLabel ? `Type: ${typeLabel}` : null,
    params.address ? `Address: ${params.address}` : null,
  ].filter(Boolean) as string[]

  return deliver(
    {
      to: params.to,
      subject: `Your LakbayNaawan manager account: ${params.spotName}`,
      text: `Manager account credentials — LakbayNaawan

Hi ${params.name},

Your manager account for "${params.spotName}" is ready.

Assigned establishment
${assignedLines.join("\n")}

Your login details
Email: ${params.to}
Temporary password: ${params.tempPassword}

Sign in to the Manager Portal at ${loginUrl}. You will be asked to set your own password the first time you sign in.

— LakbayNaawan Tourism Office`,
      html: `
      <p><strong>Manager account credentials — LakbayNaawan</strong></p>
      <p>Hi ${params.name},</p>
      <p>Your manager account for <strong>${params.spotName}</strong> is ready.</p>
      <p><strong>Assigned establishment</strong><br/>${assignedLines.map((l) => l.replace(/^([^:]+):/, "<strong>$1:</strong>")).join("<br/>")}</p>
      <p><strong>Your login details</strong><br/>
        Email: <strong>${params.to}</strong><br/>
        Temporary password: <strong>${params.tempPassword}</strong>
      </p>
      <p>Sign in to the Manager Portal at <a href="${loginUrl}">${loginUrl}</a>. You will be asked to set your own password the first time you sign in.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
    },
    `manager credentials for "${params.spotName}" (${params.to})`
  )
}

export async function sendApplicationApprovedEmail(params: {
  to: string
  name: string
  establishmentName: string
  hasExistingAccount: boolean
}): Promise<EmailResult> {
  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/manager/login`
  const accountLine = params.hasExistingAccount
    ? `It's now linked to your existing manager account — sign in at ${loginUrl} to manage it alongside your other listings.`
    : `A separate email with your manager login details is on its way.`

  return deliver({
    to: params.to,
    subject: `Your application for ${params.establishmentName} was approved`,
    text: `Hi ${params.name},

Good news — your application for "${params.establishmentName}" has been reviewed and approved by the Naawan Tourism Office. It's now live on LakbayNaawan.

${accountLine}

— LakbayNaawan Tourism Office`,
    html: `
      <p>Hi ${params.name},</p>
      <p>Good news — your application for <strong>${params.establishmentName}</strong> has been reviewed and approved by the Naawan Tourism Office. It's now live on LakbayNaawan.</p>
      <p>${accountLine}</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
  }, `approval notice for "${params.establishmentName}"`)
}

export async function sendApplicationRejectedEmail(params: {
  to: string
  name: string
  establishmentName: string
  reason: string
}): Promise<EmailResult> {
  return deliver({
    to: params.to,
    subject: `Update on your application for ${params.establishmentName}`,
    text: `Hi ${params.name},

Your application for "${params.establishmentName}" was not approved by the Naawan Tourism Office.

Reason: ${params.reason}

If you believe this was a mistake or would like to reapply with updated information, please contact the Tourism Office.

— LakbayNaawan Tourism Office`,
    html: `
      <p>Hi ${params.name},</p>
      <p>Your application for <strong>${params.establishmentName}</strong> was not approved by the Naawan Tourism Office.</p>
      <p><strong>Reason:</strong> ${params.reason}</p>
      <p>If you believe this was a mistake or would like to reapply with updated information, please contact the Tourism Office.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
  }, `rejection notice for "${params.establishmentName}"`)
}

export async function sendEmailChangeCodeEmail(params: {
  to: string
  name: string
  code: string
}): Promise<EmailResult> {
  return deliver(
    {
      to: params.to,
      subject: `Your LakbayNaawan verification code: ${params.code}`,
      text: `Hi ${params.name},

Use this code to confirm ${params.to} as your new LakbayNaawan login email:

${params.code}

The code expires in 10 minutes. If you didn't request this, ignore this email — your account is unchanged.

— LakbayNaawan Tourism Office`,
      html: `
      <p>Hi ${params.name},</p>
      <p>Use this code to confirm <strong>${params.to}</strong> as your new LakbayNaawan login email:</p>
      <p style="font-size:24px;font-weight:bold;letter-spacing:4px">${params.code}</p>
      <p>The code expires in 10 minutes. If you didn't request this, ignore this email — your account is unchanged.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
    },
    "email-change verification code"
  )
}

export async function sendPasswordResetCodeEmail(params: { to: string; name: string; code: string }): Promise<EmailResult> {
  return deliver(
    {
      to: params.to,
      subject: `Your LakbayNaawan password reset code: ${params.code}`,
      text: `Hi ${params.name},

Use this code to reset your LakbayNaawan password:

${params.code}

The code expires in 15 minutes. If you didn't ask to reset your password, ignore this email — your password is unchanged.

— LakbayNaawan Tourism Office`,
      html: `
      <p>Hi ${params.name},</p>
      <p>Use this code to reset your LakbayNaawan password:</p>
      <p style="font-size:24px;font-weight:bold;letter-spacing:4px">${params.code}</p>
      <p>The code expires in 15 minutes. If you didn't ask to reset your password, ignore this email — your password is unchanged.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
    },
    "password reset code"
  )
}
