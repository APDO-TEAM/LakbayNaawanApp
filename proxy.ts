import { auth } from "@/lib/auth/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export default auth((req: NextRequest & { auth: { user?: { role?: string } } | null }) => {
  const { pathname } = req.nextUrl
  const session = req.auth
  const role = session?.user?.role

  // Redirect authenticated users away from /login
  if (pathname === "/login" && session?.user) {
    if (role === "ADMIN") {
      return NextResponse.redirect(new URL("/admin", req.url))
    }
    if (role === "MANAGER") {
      return NextResponse.redirect(new URL("/manager", req.url))
    }
    return NextResponse.redirect(new URL("/", req.url))
  }

  // Protect /admin/* — ADMIN only
  if (pathname.startsWith("/admin")) {
    if (!session?.user) {
      const loginUrl = new URL("/login", req.url)
      loginUrl.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(loginUrl)
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", req.url))
    }
  }

  // Protect /manager/* — MANAGER or ADMIN
  if (pathname.startsWith("/manager")) {
    if (!session?.user) {
      const loginUrl = new URL("/login", req.url)
      loginUrl.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(loginUrl)
    }
    if (role !== "ADMIN" && role !== "MANAGER") {
      return NextResponse.redirect(new URL("/", req.url))
    }
  }

  return NextResponse.next()
})

export const config = {
  matcher: ["/admin/:path*", "/manager/:path*", "/login"],
}
