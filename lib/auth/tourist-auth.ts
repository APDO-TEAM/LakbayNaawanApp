import NextAuth from "next-auth"
import { credentialsFor, sessionCallbacks } from "@/lib/auth/credentials"

// Tourist Account session (#177, #193): its own cookie and endpoint (/api/tourist-auth), separate
// from the staff portal's, so a browser can be signed in to both without one replacing the other.

const secure = process.env.NODE_ENV === "production"
export const TOURIST_SESSION_COOKIE = `${secure ? "__Secure-" : ""}ln-tourist.session-token`
const base = { httpOnly: true, sameSite: "lax" as const, path: "/", secure }

export const { handlers: touristHandlers, auth: touristAuth, signIn: touristSignIn, signOut: touristSignOut } = NextAuth({
  basePath: "/api/tourist-auth",
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/account/sign-in" },
  cookies: {
    sessionToken: { name: TOURIST_SESSION_COOKIE, options: base },
    callbackUrl: { name: `${secure ? "__Secure-" : ""}ln-tourist.callback-url`, options: base },
    csrfToken: { name: `${secure ? "__Host-" : ""}ln-tourist.csrf-token`, options: base },
  },
  callbacks: sessionCallbacks,
  providers: [credentialsFor("tourist")],
})

/** The signed-in Tourist Account, or null. */
export async function getTouristSession() {
  const s = await touristAuth()
  return s?.user?.role === "TOURIST" ? s : null
}
