import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/db/prisma"
import { credentialsFor, sessionCallbacks } from "@/lib/auth/credentials"

export { PORTAL_ROLES } from "@/lib/auth/credentials"

// Staff portal session: Tourism Officer (Admin) and Establishment Manager — the only sign-in (#241).
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/admin/login" },
  callbacks: sessionCallbacks,
  providers: [credentialsFor("staff")],
})
