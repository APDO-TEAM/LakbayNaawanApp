import { auth } from "@/lib/auth/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export default auth((req: NextRequest & { auth: { user?: { role?: string; status?: string } } | null }) => {
  const { pathname } = req.nextUrl
  const session = req.auth
  const role = session?.user?.role
  const status = session?.user?.status

  // ── Suspended/inactive accounts → back to staff login ──────────────────
  if ((pathname.startsWith("/admin") || pathname.startsWith("/manager")) && status && status !== "ACTIVE") {
    return NextResponse.redirect(new URL("/admin/login?error=AccountSuspended", req.url))
  }

  // ── Admin routes: ADMIN only ──────────────────────────────────────────
  if (pathname.startsWith("/admin")) {
    if (!session?.user) {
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
    if (!session?.user) {
      const url = new URL("/admin/login", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "MANAGER") return NextResponse.next()
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  // ── Tourist Account: TOURIST only; sign-in and sign-up stay open (#177) ─
  if (pathname.startsWith("/account")) {
    if (!session?.user || (status && status !== "ACTIVE")) {
      const url = new URL("/account/sign-in", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "TOURIST") return NextResponse.next()
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    if (role === "MANAGER") return NextResponse.redirect(new URL("/manager", req.url))
    return NextResponse.redirect(new URL("/account/sign-in", req.url))
  }

  return NextResponse.next()
})

export const config = {
  // /admin/login is excluded so this middleware never redirects it to itself (it lives
  // outside app/admin/(protected), which is where the real requireAdmin() gate is — see
  // that layout's comment for why the login page can't be nested under it). The "already
  // signed in" bounce for that page is handled server-side in app/admin/login/page.tsx.
  matcher: ["/admin", "/admin/((?!login).*)", "/manager/:path*", "/account", "/account/((?!sign-in|sign-up).*)"],
}
