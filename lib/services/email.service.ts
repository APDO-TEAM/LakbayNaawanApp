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
export type EmailResult = { sent: boolean; status: EmailStatus; error?: string }

async function deliver(mail: { to: string; subject: string; text: string; html: string }, what: string): Promise<EmailResult> {
  const transport = getTransport()
  if (!transport) {
    // No SMTP configured — a missing mail server mustn't block creating the
    // account or listing, so report it instead of throwing.
    console.warn(`[email] SMTP not configured — would have emailed ${what} to ${mail.to}`)
    return { sent: false, status: "not-configured" }
  }
  try {
    await transport.sendMail({ from: FROM_ADDRESS, ...mail })
    return { sent: true, status: "sent" }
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

export async function sendManagerCredentialsEmail(params: {
  to: string
  name: string
  tempPassword: string
  spotName: string
  /** DESTINATION | DINING | ACCOMMODATION — shown so the manager knows what they were assigned. */
  establishmentType?: string
  address?: string | null
}): Promise<EmailResult> {
  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/admin/login`
  const typeLabel = params.establishmentType ? ESTABLISHMENT_TYPE_LABELS[params.establishmentType] ?? params.establishmentType : null
  const assignedLines = [
    `Establishment: ${params.spotName}`,
    typeLabel ? `Type: ${typeLabel}` : null,
    params.address ? `Address: ${params.address}` : null,
  ].filter(Boolean) as string[]

  return deliver(
    {
      to: params.to,
      subject: `Your LakbayNaawan manager account for ${params.spotName}`,
      text: `Hi ${params.name},

An account has been created for you to manage "${params.spotName}" on LakbayNaawan.

${assignedLines.join("\n")}

Your login details
Email: ${params.to}
Temporary password: ${params.tempPassword}

Sign in at ${loginUrl} and change your password after logging in.

— LakbayNaawan Tourism Office`,
      html: `
      <p>Hi ${params.name},</p>
      <p>An account has been created for you to manage <strong>${params.spotName}</strong> on LakbayNaawan.</p>
      <p>${assignedLines.map((l) => l.replace(/^([^:]+):/, "<strong>$1:</strong>")).join("<br/>")}</p>
      <p><strong>Your login details</strong><br/>
        Email: <strong>${params.to}</strong><br/>
        Temporary password: <strong>${params.tempPassword}</strong>
      </p>
      <p>Sign in at <a href="${loginUrl}">${loginUrl}</a> and change your password after logging in.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
    },
    `manager credentials for "${params.spotName}"`
  )
}

export async function sendApplicationApprovedEmail(params: {
  to: string
  name: string
  establishmentName: string
  hasExistingAccount: boolean
}): Promise<EmailResult> {
  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/admin/login`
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
