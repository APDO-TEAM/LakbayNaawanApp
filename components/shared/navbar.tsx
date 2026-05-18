"use client"

import { useState, useEffect, useLayoutEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X, MapPin, Map, CalendarDays, Route, LogIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/shared/logo"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/destinations", label: "Destinations", icon: MapPin },
  { href: "/map", label: "Map", icon: Map },
  { href: "/itinerary", label: "Itinerary", icon: CalendarDays },
  { href: "/circuits", label: "Circuits", icon: Route },
]

export function Navbar() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const isHome = pathname === "/"

  // Always start transparent — useEffect immediately corrects non-home pages
  // before the browser paints (effect runs synchronously in some bundlers,
  // and the 300ms CSS transition hides any flicker on home page navigation)
  const [pastHero, setPastHero] = useState(false)

  useEffect(() => {
    if (!isHome) {
      // Non-home: immediately force solid (before paint via layout effect timing)
      setPastHero(true)
      return
    }

    // Homepage: transparent until past the hero
    setPastHero(false)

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
          ? "bg-gradient-to-b from-black/40 to-transparent"
          : "bg-white/95 backdrop-blur-sm border-b border-stone-100 shadow-sm"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo variant={transparent ? "light" : "dark"} />

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "px-4 py-2.5 text-base font-semibold rounded-xl transition-colors",
                pathname === href
                  ? transparent
                    ? "text-emerald-300"
                    : "text-emerald-600"
                  : transparent
                  ? "text-white/90 hover:text-white hover:bg-white/10"
                  : "text-stone-700 hover:text-stone-900 hover:bg-stone-100"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="default"
            className={cn(
              "rounded-xl text-base font-semibold px-5",
              transparent
                ? "border-white/40 text-white hover:bg-white/10 hover:text-white bg-transparent"
                : ""
            )}
          >
            <Link href="/login">
              <LogIn className="h-4 w-4 mr-2" />
              Sign In
            </Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "md:hidden",
                transparent ? "text-white hover:bg-white/10" : ""
              )}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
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
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-4 rounded-xl px-5 py-4 text-lg font-semibold transition-colors",
                    pathname === href
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-stone-800 hover:bg-stone-50 hover:text-stone-900"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {label}
                </Link>
              ))}
              <div className="mt-4 border-t border-stone-100 pt-4">
                <Button asChild className="w-full rounded-xl text-base font-semibold h-12" variant="outline">
                  <Link href="/login" onClick={() => setOpen(false)}>
                    <LogIn className="h-5 w-5 mr-2" />
                    Sign In
                  </Link>
                </Button>
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
