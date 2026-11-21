"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BedDouble, CalendarDays, Map, Map as MapIcon, MapPin, Menu, Utensils, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/shared/logo"
import { cn } from "@/lib/utils"

// The final order with outline icons (#244): Itinerary first, Map last. No sign-in or Register —
// establishment registration stays in the footer; staff sign in at /admin/login.
const NAV_LINKS = [
  { href: "/itinerary", label: "Itinerary", icon: MapIcon },
  { href: "/destinations", label: "Tourist Spots", icon: MapPin },
  { href: "/dining", label: "Dining", icon: Utensils },
  { href: "/accommodations", label: "Accommodation", icon: BedDouble },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/map", label: "Map", icon: Map },
]

/** The section the current page belongs to, so detail pages keep their item highlighted. */
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

export function Navbar() {
  // No Tourist Accounts (#241): visitors browse and plan without signing in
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
        // Over the full-screen hero on the homepage; in the page flow elsewhere
        isHome ? "fixed inset-x-0 top-0 z-50 w-full" : "sticky top-0 z-50 w-full",
        // No transition on initial mount — class changes instantly to avoid flash
        // Transition only added after mount via the state-driven class
        transparent
          ? "bg-stone-950/45 backdrop-blur-md"
          : "bg-white/95 backdrop-blur-sm border-b border-stone-100 shadow-sm"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo variant={transparent ? "light" : "dark"} />

        {/* Nav links grouped together and pushed to the right,
            not spread across the bar — matches the provided mockup. */}
        {/* Full menu from 1024px; tablets and phones use the menu button (#175) */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-4">
          <nav className="flex items-center gap-0.5 xl:gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label, icon: Icon }: (typeof NAV_LINKS)[number]) => {
              const active = isActive(pathname, href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-base font-bold rounded-xl transition-colors xl:px-3",
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : transparent
                      ? "text-white hover:bg-white/10"
                      : "text-stone-800 hover:text-emerald-700 hover:bg-stone-50"
                  )}
                >
                  <Icon aria-hidden className="h-[18px] w-[18px] stroke-[1.8]" />{label}
                </Link>
              )
            })}
          </nav>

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
              {NAV_LINKS.map(({ href, label, icon: Icon }: (typeof NAV_LINKS)[number]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-5 py-4 text-lg font-bold transition-colors",
                    isActive(pathname, href)
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-stone-800 hover:bg-stone-50 hover:text-stone-900"
                  )}
                >
                  <Icon aria-hidden className="h-5 w-5 stroke-[1.8]" />{label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
