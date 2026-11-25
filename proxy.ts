import { auth } from "@/lib/auth/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export default auth((req: NextRequest & { auth: { user?: { role?: string; status?: string } } | null }) => {
  const { pathname } = req.nextUrl
  const session = req.auth
  // Only staff sign in (#241): a leftover Tourist sign-in counts as signed out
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
      const url = new URL("/manager/login", req.url) // the Manager Portal's sign-in (#326)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "MANAGER") return NextResponse.next()
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  return NextResponse.next()
})

export const config = {
  // /admin/login is excluded so this middleware never redirects it to itself (it lives
  // outside app/admin/(protected), which is where the real requireAdmin() gate is — see
  // that layout's comment for why the login page can't be nested under it). The "already
  // signed in" bounce for that page is handled server-side in app/admin/login/page.tsx.
  // /admin/forgot-password (#191) is open for the same reason: it's used while signed out.
  // /manager/login (#326) is the Manager Portal's own sign-in page, open while signed out
  matcher: ["/admin", "/admin/((?!login|forgot-password).*)", "/manager", "/manager/((?!login).*)"],
}
