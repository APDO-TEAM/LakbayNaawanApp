"use client"

import { useState, useEffect } from "react"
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
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const isHome = pathname === "/"

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-200",
        scrolled || !isHome
          ? "bg-white/95 backdrop-blur-sm border-b border-stone-100 shadow-sm"
          : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo variant={scrolled || !isHome ? "dark" : "light"} />

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                pathname === href
                  ? "text-emerald-600"
                  : scrolled || !isHome
                  ? "text-stone-600 hover:text-stone-900 hover:bg-stone-50"
                  : "text-white/80 hover:text-white hover:bg-white/10"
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
            size="sm"
            className={cn(
              "rounded-xl",
              !scrolled && isHome
                ? "border-white/40 text-white hover:bg-white/10 hover:text-white bg-transparent"
                : ""
            )}
          >
            <Link href="/login">
              <LogIn className="h-4 w-4 mr-1.5" />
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
                !scrolled && isHome ? "text-white hover:bg-white/10" : ""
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
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav className="flex flex-col gap-1 p-4" aria-label="Mobile navigation">
              {NAV_LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                    pathname === href
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-stone-700 hover:bg-stone-50 hover:text-stone-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
              <div className="mt-4 border-t border-stone-100 pt-4">
                <Button asChild className="w-full rounded-xl" variant="outline">
                  <Link href="/login" onClick={() => setOpen(false)}>
                    <LogIn className="h-4 w-4 mr-1.5" />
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
