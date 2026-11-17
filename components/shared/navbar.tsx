"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X, UserPlus, CircleUser } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/shared/logo"
import { cn } from "@/lib/utils"

// Text-only, bold items (Revision Report v4 §1.1); Register keeps its icon
const NAV_LINKS = [
  { href: "/destinations", label: "Tourist Spots" },
  { href: "/dining", label: "Dining" },
  { href: "/accommodations", label: "Accommodation" },
  { href: "/events", label: "Events" },
  { href: "/map", label: "Map" },
  { href: "/itinerary", label: "Itinerary" },
]

/** The section the current page belongs to, so detail pages keep their item highlighted. */
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

export function Navbar() {
  // Tourist Account entry (#177): Sign In, or My Account once a tourist is signed in
  // Read from the Tourist Account's own session, not the staff portal's (#193)
  const pathnameNow = usePathname()
  const [touristSignedIn, setTouristSignedIn] = useState(false)
  useEffect(() => {
    let live = true
    fetch("/api/tourist-auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (live) setTouristSignedIn(s?.user?.role === "TOURIST") })
      .catch(() => {})
    return () => { live = false }
  }, [pathnameNow])
  const account = touristSignedIn ? { href: "/account", label: "My Account" } : { href: "/account/sign-in", label: "Sign In" }
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const isHome = pathname === "/"

  // Non-home pages start with solid navbar; home page starts transparent until scrolled past hero
  const [pastHero, setPastHero] = useState(!isHome)

  useEffect(() => {
    if (!isHome) {
      return
    }

    // Homepage: transparent until past the hero
    const THRESHOLD = Math.max(window.innerHeight * 0.8, 100)
    const check = () => setPastHero(window.scrollY > THRESHOLD)
    check()
    window.addEventListener("scroll", check, { passive: true })
    return () => window.removeEventListener("scroll", check)
  }, [isHome])

  const transparent = isHome && !pastHero

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full",
        // No transition on initial mount — class changes instantly to avoid flash
        // Transition only added after mount via the state-driven class
        transparent
          ? "bg-black/25 backdrop-blur-sm"
          : "bg-white/95 backdrop-blur-sm border-b border-stone-100 shadow-sm"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo variant={transparent ? "light" : "dark"} />

        {/* Nav links and Register grouped together and pushed to the right,
            not spread across the bar — matches the provided mockup. */}
        {/* Full menu from 1024px; tablets and phones use the menu button (#175) */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-4">
          <nav className="flex items-center gap-0.5 xl:gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }: (typeof NAV_LINKS)[number]) => {
              const active = isActive(pathname, href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap px-2.5 py-2 text-base font-bold rounded-xl transition-colors xl:px-3.5",
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : transparent
                      ? "text-white hover:bg-white/10"
                      : "text-stone-800 hover:text-emerald-700 hover:bg-stone-50"
                  )}
                >
                  {label}
                </Link>
              )
            })}
          </nav>

          {/* Icon only on narrower laptops, so the menu stays on one line */}
          <Button asChild variant="outline" className="rounded-full border-emerald-700 px-2.5 font-bold text-emerald-800 hover:bg-emerald-50 xl:px-4">
            <Link href={account.href} aria-label={account.label} title={account.label}>
              <CircleUser className="h-4 w-4 xl:mr-1.5" />
              <span className="hidden xl:inline">{account.label}</span>
            </Link>
          </Button>
          <Button
            asChild
            className="rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
          >
            <Link href="/register">
              <UserPlus className="mr-1.5 h-4 w-4" />
              Register
            </Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "lg:hidden",
                transparent ? "text-white hover:bg-white/10" : ""
              )}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0" hideClose>
            <div className="flex h-16 items-center border-b border-stone-100 px-6">
              <Logo />
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-6 w-6" />
              </Button>
            </div>
            <nav className="flex flex-col gap-1 p-4" aria-label="Mobile navigation">
              {NAV_LINKS.map(({ href, label }: (typeof NAV_LINKS)[number]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className={cn(
                    "rounded-xl px-5 py-4 text-lg font-bold transition-colors",
                    isActive(pathname, href)
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-stone-800 hover:bg-stone-50 hover:text-stone-900"
                  )}
                >
                  {label}
                </Link>
              ))}
              <Link
                href={account.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-4 rounded-xl px-5 py-4 text-lg font-semibold border border-emerald-700 text-emerald-800 mt-2"
              >
                <CircleUser className="h-5 w-5 shrink-0" />
                {account.label}
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="flex items-center gap-4 rounded-xl px-5 py-4 text-lg font-semibold bg-emerald-600 text-white mt-2"
              >
                <UserPlus className="h-5 w-5 shrink-0" />
                Register
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
