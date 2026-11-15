import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import Credentials from "next-auth/providers/credentials"
import { headers } from "next/headers"
import { prisma } from "@/lib/db/prisma"
import { compare } from "bcryptjs"
import { z } from "zod"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  // Tourist accounts sign in on their own page and staff on the Admin Portal; neither works on the other (#177)
  portal: z.enum(["staff", "tourist"]).default("staff"),
})

/** Which roles may sign in through each portal (#177). */
export const PORTAL_ROLES = { staff: ["ADMIN", "MANAGER"], tourist: ["TOURIST"] } as const

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/admin/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const dbUser = user as {
          id?: string
          role?: string
          status?: string
        }
        token.id = dbUser.id
        token.role = dbUser.role
        token.status = dbUser.status
      }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.id as string
      session.user.role = token.role as string
      session.user.status = token.status as string
      return session
    },
  },
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials)
        if (!parsed.success) return null

        const headersList = await headers()
        const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
        const rl = rateLimit(`login:${ip}`, RATE_LIMITS.LOGIN_ATTEMPT)
        if (!rl.allowed) {
          console.warn("[auth] Rate limit hit for login attempt", { ip })
          return null
        }

        let user
        try {
          user = await prisma.user.findUnique({
            where: { email: parsed.data.email },
            select: {
              id: true,
              email: true,
              name: true,
              image: true,
              password: true,
              role: true,
              status: true,
            },
          })
        } catch (err) {
          console.error("[auth] DB error during login:", err)
          return null
        }

        if (!user?.password) return null

        // Block inactive / banned users
        if (user.status === "INACTIVE" || user.status === "BANNED") {
          return null
        }

        const isValid = await compare(parsed.data.password, user.password)
        if (!isValid) return null
        if (!(PORTAL_ROLES[parsed.data.portal] as readonly string[]).includes(user.role)) return null

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          status: user.status,
        }
      },
    }),
  ],
})
