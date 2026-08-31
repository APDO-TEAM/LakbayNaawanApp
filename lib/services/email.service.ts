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
