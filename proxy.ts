import { auth } from "@/lib/auth/auth"
import { getToken } from "next-auth/jwt"
import { TOURIST_SESSION_COOKIE } from "@/lib/auth/tourist-auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export default auth(async (req: NextRequest & { auth: { user?: { role?: string; status?: string } } | null }) => {
  const { pathname } = req.nextUrl
  const session = req.auth
  // A Tourist role in the staff cookie is a sign-in from before the two sessions were separated (#193):
  // treat it as signed out of the staff portal rather than as an account without access
  const staff = session?.user?.role === "TOURIST" ? null : session
  const role = staff?.user?.role
  const status = staff?.user?.status

  // ── Suspended/inactive accounts → back to staff login ──────────────────
  if ((pathname.startsWith("/admin") || pathname.startsWith("/manager")) && status && status !== "ACTIVE") {
    return NextResponse.redirect(new URL("/admin/login?error=AccountSuspended", req.url))
  }

  // ── Admin routes: ADMIN only ──────────────────────────────────────────
  if (pathname.startsWith("/admin")) {
    if (!staff?.user) {
      const url = new URL("/admin/login", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "ADMIN") return NextResponse.next()
    if (role === "MANAGER") return NextResponse.redirect(new URL("/manager", req.url))
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  // ── Manager routes: MANAGER only ─────────────────────────────────────
  if (pathname.startsWith("/manager")) {
    if (!staff?.user) {
      const url = new URL("/admin/login", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "MANAGER") return NextResponse.next()
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  // ── Tourist Account: its own session only; sign-in and sign-up stay open (#177) ─
  // The staff session above is a different cookie: an Admin or Manager signed in in the same
  // browser neither opens nor redirects Tourist pages (#193)
  if (pathname.startsWith("/account")) {
    const tourist = await getToken({
      req, secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
      cookieName: TOURIST_SESSION_COOKIE, salt: TOURIST_SESSION_COOKIE,
    })
    if (tourist?.role === "TOURIST" && (!tourist.status || tourist.status === "ACTIVE")) return NextResponse.next()
    const url = new URL("/account/sign-in", req.url)
    url.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
})

export const config = {
  // /admin/login is excluded so this middleware never redirects it to itself (it lives
  // outside app/admin/(protected), which is where the real requireAdmin() gate is — see
  // that layout's comment for why the login page can't be nested under it). The "already
  // signed in" bounce for that page is handled server-side in app/admin/login/page.tsx.
  // /admin/forgot-password (#191) is open for the same reason: it's used while signed out.
  matcher: ["/admin", "/admin/((?!login|forgot-password).*)", "/manager/:path*", "/account", "/account/((?!sign-in|sign-up).*)"],
}
