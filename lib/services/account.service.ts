import { createHash, randomInt } from "crypto"
import { compare, hash } from "bcryptjs"
import { prisma } from "@/lib/db/prisma"
import { sendEmailChangeCodeEmail, type EmailStatus } from "@/lib/services/email.service"

const CODE_TTL_MS = 10 * 60 * 1000

// Email-change codes live in NextAuth's VerificationToken table. Only a hash
// of the code is stored; the identifier ties it to one user + new address.
const identifierFor = (userId: string, newEmail: string) => `email-change:${userId}:${newEmail}`
const hashCode = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex")

async function verifyCurrentPassword(userId: string, currentPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password: true, name: true, email: true } })
  if (!user?.password) return null
  return (await compare(currentPassword, user.password)) ? user : null
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await verifyCurrentPassword(userId, currentPassword)
  if (!user) return { ok: false as const, error: "Current password is incorrect." }
  await prisma.user.update({ where: { id: userId }, data: { password: await hash(newPassword, 12), mustChangePassword: false } })
  return { ok: true as const }
}

export async function requestEmailChange(
  userId: string,
  currentPassword: string,
  newEmail: string
): Promise<{ ok: true; emailStatus: EmailStatus } | { ok: false; error: string }> {
  const user = await verifyCurrentPassword(userId, currentPassword)
  if (!user) return { ok: false, error: "Current password is incorrect." }
  if (newEmail === user.email.toLowerCase()) return { ok: false, error: "That's already your login email." }
  const taken = await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } })
  if (taken) return { ok: false, error: "That email is already used by another account." }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const identifier = identifierFor(userId, newEmail)
  await prisma.$transaction([
    // One live code per user: requesting again replaces any earlier one.
    prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `email-change:${userId}:` } } }),
    prisma.verificationToken.create({
      data: { identifier, token: hashCode(userId, code), expires: new Date(Date.now() + CODE_TTL_MS) },
    }),
  ])

  const result = await sendEmailChangeCodeEmail({ to: newEmail, name: user.name ?? newEmail, code })
  if (result.status === "not-configured" && process.env.NODE_ENV !== "production") {
    // Local development without SMTP: surface the code in the server log so
    // the flow can still be exercised. Never done in production.
    console.warn(`[account] DEV ONLY — email-change code for ${newEmail}: ${code}`)
  }
  if (!result.sent) {
    if (process.env.NODE_ENV === "production" || result.status === "failed") {
      await prisma.verificationToken.deleteMany({ where: { identifier } })
      return {
        ok: false,
        error:
          result.status === "not-configured"
            ? "Email isn't set up on the server yet, so a verification code can't be sent. Please contact the administrator."
            : `The verification email couldn't be sent${result.error ? ` (${result.error})` : ""}. Please try again.`,
      }
    }
  }
  return { ok: true, emailStatus: result.status }
}

export async function confirmEmailChange(userId: string, newEmail: string, code: string) {
  const identifier = identifierFor(userId, newEmail)
  const record = await prisma.verificationToken.findFirst({ where: { identifier } })
  if (!record || record.expires < new Date()) {
    return { ok: false as const, error: "This code has expired. Request a new one." }
  }
  if (record.token !== hashCode(userId, code)) {
    return { ok: false as const, error: "Incorrect code." }
  }
  const taken = await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } })
  if (taken && taken.id !== userId) {
    return { ok: false as const, error: "That email is already used by another account." }
  }
  const before = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } })
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { email: newEmail, emailVerified: new Date() } }),
    prisma.verificationToken.deleteMany({ where: { identifier } }),
  ])
  return { ok: true as const, oldEmail: before.email }
}
