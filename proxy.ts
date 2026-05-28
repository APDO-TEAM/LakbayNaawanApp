import { auth } from "@/lib/auth/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export default auth((req: NextRequest & { auth: { user?: { role?: string; status?: string } } | null }) => {
  const { pathname } = req.nextUrl
  const session = req.auth
  const role = session?.user?.role
  const status = session?.user?.status

  // ── Redirect already-authenticated users away from /login ─────────────
  if (pathname === "/login" && session?.user) {
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    if (role === "MANAGER") return NextResponse.redirect(new URL("/manager", req.url))
    return NextResponse.redirect(new URL("/", req.url))
  }

  // ── Suspended/inactive accounts → back to login ───────────────────────
  if ((pathname.startsWith("/admin") || pathname.startsWith("/manager")) && status && status !== "ACTIVE") {
    return NextResponse.redirect(new URL("/login?error=AccountSuspended", req.url))
  }

  // ── Admin routes: ADMIN only ──────────────────────────────────────────
  if (pathname.startsWith("/admin")) {
    if (!session?.user) {
      const url = new URL("/login", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "ADMIN") return NextResponse.next()
    if (role === "MANAGER") return NextResponse.redirect(new URL("/manager", req.url))
    // TOURIST or unknown
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  // ── Manager routes: MANAGER only ─────────────────────────────────────
  if (pathname.startsWith("/manager")) {
    if (!session?.user) {
      const url = new URL("/login", req.url)
      url.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(url)
    }
    if (role === "MANAGER") return NextResponse.next()
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url))
    // TOURIST or unknown
    return NextResponse.redirect(new URL("/unauthorized", req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: ["/admin/:path*", "/manager/:path*", "/login"],
}
