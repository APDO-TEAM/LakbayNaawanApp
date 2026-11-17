import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "@/lib/db/prisma"
import { credentialsFor, sessionCallbacks } from "@/lib/auth/credentials"

export { PORTAL_ROLES } from "@/lib/auth/credentials"

// Staff portal session: Tourism Officer (Admin) and Establishment Manager. Tourist Accounts have
// their own session in tourist-auth.ts, so the two never overwrite each other (#193).
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/admin/login" },
  callbacks: sessionCallbacks,
  providers: [credentialsFor("staff")],
})
