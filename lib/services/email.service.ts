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

export async function sendManagerCredentialsEmail(params: {
  to: string
  name: string
  tempPassword: string
  spotName: string
}) {
  const transport = getTransport()
  if (!transport) {
    // No SMTP configured (e.g. local dev without .env SMTP_HOST) — log instead of
    // throwing, since a missing mail server shouldn't block tourist spot creation.
    console.warn(
      `[email] SMTP not configured — would have emailed credentials for "${params.spotName}" to ${params.to}`
    )
    return { sent: false }
  }

  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/admin/login`

  await transport.sendMail({
    from: FROM_ADDRESS,
    to: params.to,
    subject: `Your LakbayNaawan manager account for ${params.spotName}`,
    text: `Hi ${params.name},

An account has been created for you to manage "${params.spotName}" on LakbayNaawan.

Email: ${params.to}
Temporary password: ${params.tempPassword}

Sign in at ${loginUrl} and change your password after logging in.

— LakbayNaawan Tourism Office`,
    html: `
      <p>Hi ${params.name},</p>
      <p>An account has been created for you to manage <strong>${params.spotName}</strong> on LakbayNaawan.</p>
      <p>
        Email: <strong>${params.to}</strong><br/>
        Temporary password: <strong>${params.tempPassword}</strong>
      </p>
      <p>Sign in at <a href="${loginUrl}">${loginUrl}</a> and change your password after logging in.</p>
      <p>— LakbayNaawan Tourism Office</p>
    `,
  })

  return { sent: true }
}

export async function sendApplicationApprovedEmail(params: {
  to: string
  name: string
  establishmentName: string
  hasExistingAccount: boolean
}) {
  const transport = getTransport()
  if (!transport) {
    console.warn(
      `[email] SMTP not configured — would have emailed approval notice for "${params.establishmentName}" to ${params.to}`
    )
    return { sent: false }
  }

  const loginUrl = `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/admin/login`
  const accountLine = params.hasExistingAccount
    ? `It's now linked to your existing manager account — sign in at ${loginUrl} to manage it alongside your other listings.`
    : `A separate email with your manager login details is on its way.`

  await transport.sendMail({
    from: FROM_ADDRESS,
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
  })

  return { sent: true }
}

export async function sendApplicationRejectedEmail(params: {
  to: string
  name: string
  establishmentName: string
  reason: string
}) {
  const transport = getTransport()
  if (!transport) {
    console.warn(
      `[email] SMTP not configured — would have emailed rejection notice for "${params.establishmentName}" to ${params.to}`
    )
    return { sent: false }
  }

  await transport.sendMail({
    from: FROM_ADDRESS,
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
  })

  return { sent: true }
}
