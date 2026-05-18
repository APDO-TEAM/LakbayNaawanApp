import type { Metadata } from "next"
import Link from "next/link"
import { ShieldX, Home, LayoutDashboard, Store } from "lucide-react"
import { auth } from "@/lib/auth/auth"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Access Denied",
  description: "You do not have permission to view this page.",
}

export default async function UnauthorizedPage() {
  const session = await auth()
  const role = session?.user?.role as string | undefined

  let ctaHref = "/"
  let ctaLabel = "Return Home"
  let ctaIcon = <Home className="mr-2 h-4 w-4" />

  if (role === "ADMIN") {
    ctaHref = "/admin"
    ctaLabel = "Go to Admin Dashboard"
    ctaIcon = <LayoutDashboard className="mr-2 h-4 w-4" />
  } else if (role === "MANAGER") {
    ctaHref = "/manager"
    ctaLabel = "Go to Manager Dashboard"
    ctaIcon = <Store className="mr-2 h-4 w-4" />
  }

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-100 mx-auto mb-6">
          <ShieldX className="h-10 w-10 text-red-600" />
        </div>

        <h1 className="text-3xl font-bold text-stone-900 mb-3">Access Denied</h1>

        <p className="text-stone-600 text-base leading-relaxed mb-2">
          You don&apos;t have permission to access this page.
        </p>

        {role ? (
          <p className="text-sm text-stone-400 mb-8">
            Your account role (<span className="font-semibold text-stone-600">{role}</span>) does not have access to the requested resource.
          </p>
        ) : (
          <p className="text-sm text-stone-400 mb-8">
            Please sign in with an authorized account to continue.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11 px-6">
            <Link href={ctaHref}>
              {ctaIcon}
              {ctaLabel}
            </Link>
          </Button>
          {role && ctaHref !== "/" && (
            <Button asChild variant="outline" className="rounded-xl h-11 px-6">
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Return Home
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
