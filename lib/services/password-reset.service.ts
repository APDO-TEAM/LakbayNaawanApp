import { createHash, randomInt } from "crypto"
import { hash } from "bcryptjs"
import { prisma } from "@/lib/db/prisma"
import { sendPasswordResetCodeEmail } from "@/lib/services/email.service"

// Forgot password for the staff portal (#191): a 6-digit code by email, then a new password.
// Codes live in NextAuth's VerificationToken table (only a hash is stored), like email-change codes.
// The response never says whether an email has an account.

const CODE_TTL_MS = 15 * 60 * 1000
const MAX_TRIES = 5
const STAFF = ["ADMIN", "MANAGER"] as const
const identifierFor = (userId: string) => `password-reset:${userId}`
const hashCode = (userId: string, code: string) => createHash("sha256").update(`reset:${userId}:${code}`).digest("hex")

async function findStaff(email: string) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, select: { id: true, name: true, email: true, role: true, status: true } })
  return user && (STAFF as readonly string[]).includes(user.role) && user.status === "ACTIVE" ? user : null
}

/** Sends a code when the email belongs to an active staff account. Always answers the same way. */
export async function requestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await findStaff(email)
  if (!user) return { ok: true }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const identifier = identifierFor(user.id)
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: identifier } } }), // one live code
    prisma.verificationToken.create({ data: { identifier: `${identifier}:0`, token: hashCode(user.id, code), expires: new Date(Date.now() + CODE_TTL_MS) } }),
  ])
  const result = await sendPasswordResetCodeEmail({ to: user.email, name: user.name ?? user.email, code })
  if (result.status === "not-configured" && process.env.NODE_ENV !== "production") {
    console.warn(`[password-reset] DEV ONLY — code for ${user.email}: ${code}`) // local development without SMTP
    return { ok: true }
  }
  if (!result.sent) {
    await prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: identifier } } })
    return { ok: false, error: "The reset email couldn't be sent right now. Please try again or contact the Naawan Tourism Office." }
  }
  return { ok: true }
}

/** Sets a new password with the emailed code. A code works once and allows a few wrong tries. */
export async function resetPasswordWithCode(email: string, code: string, newPassword: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const invalid = { ok: false as const, error: "That code is incorrect or has expired. Request a new one." }
  const user = await findStaff(email)
  if (!user) return invalid
  const identifier = identifierFor(user.id)
  const record = await prisma.verificationToken.findFirst({ where: { identifier: { startsWith: identifier } } })
  if (!record || record.expires < new Date()) return invalid
  if (record.token !== hashCode(user.id, code)) {
    // Count wrong tries in the identifier; too many and the code is gone
    const tries = Number(record.identifier.split(":").pop()) + 1
    await prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } })
    if (tries < MAX_TRIES) await prisma.verificationToken.create({ data: { identifier: `${identifier}:${tries}`, token: record.token, expires: record.expires } })
    return invalid
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password: await hash(newPassword, 12), mustChangePassword: false } }),
    prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: identifier } } }),
  ])
  return { ok: true }
}
