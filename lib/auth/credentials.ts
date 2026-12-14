import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { headers } from "next/headers"
import { compare } from "bcryptjs"
import { z } from "zod"
import { prisma } from "@/lib/db/prisma"
import { CredentialsSignin } from "next-auth"
import { rateLimit, isRateLimited, clearRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"

/** Shown to the user instead of "wrong password" when sign-ins are paused for too many failures */
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts"
}

// Shared by the two sign-ins (#193): the staff portal (Admin, Manager) and the Tourist Account each
// have their own session, so signing in to one never replaces the other in the same browser.

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

/** Which roles may sign in through each portal (#177). */
// Only staff sign in: Tourist Accounts were removed (#241)
export const PORTAL_ROLES = { staff: ["ADMIN", "MANAGER"] } as const
export type Portal = keyof typeof PORTAL_ROLES

export function credentialsFor(portal: Portal) {
  return Credentials({
    async authorize(credentials) {
      const parsed = credentialsSchema.safeParse(credentials)
      if (!parsed.success) return null

      const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
      const email = parsed.data.email.trim().toLowerCase()
      // Only wrong passwords count (per email and per network); a correct sign-in clears that email's count.
      const perEmail = `login:${ip}:${email}`, perNetwork = `login-net:${ip}`
      if (isRateLimited(perEmail, RATE_LIMITS.LOGIN_ATTEMPT).limited || isRateLimited(perNetwork, RATE_LIMITS.LOGIN_ATTEMPT_PER_NETWORK).limited) {
        console.warn("[auth] Too many failed sign-ins", { ip })
        throw new TooManyAttempts()
      }
      const fail = () => {
        rateLimit(perEmail, RATE_LIMITS.LOGIN_ATTEMPT)
        rateLimit(perNetwork, RATE_LIMITS.LOGIN_ATTEMPT_PER_NETWORK)
        return null
      }

      let user
      try {
        user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: { id: true, email: true, name: true, image: true, password: true, role: true, status: true },
        })
      } catch (err) {
        console.error("[auth] DB error during login:", err)
        return null
      }
      if (!user?.password) return fail()
      if (user.status === "INACTIVE" || user.status === "BANNED") return fail() // blocked accounts
      if (!(await compare(parsed.data.password, user.password))) return fail()
      // Each portal signs in only its own roles
      if (!(PORTAL_ROLES[portal] as readonly string[]).includes(user.role)) return fail()
      clearRateLimit(perEmail)

      return { id: user.id, email: user.email, name: user.name, image: user.image, role: user.role, status: user.status }
    },
  })
}

export const sessionCallbacks: NextAuthConfig["callbacks"] = {
  async jwt({ token, user }) {
    if (user) {
      const u = user as { id?: string; role?: string; status?: string }
      token.id = u.id
      token.role = u.role
      token.status = u.status
    }
    return token
  },
  async session({ session, token }) {
    session.user.id = token.id as string
    session.user.role = token.role as string
    session.user.status = token.status as string
    return session
  },
}
