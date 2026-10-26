"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X, MapPin, Map, CalendarDays, UtensilsCrossed, Hotel, Sparkles, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Logo } from "@/components/shared/logo"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "/destinations", label: "Tourist Spots", icon: MapPin },
  { href: "/dining", label: "Dining", icon: UtensilsCrossed },
  { href: "/accommodations", label: "Stay", icon: Hotel },
  { href: "/activities", label: "Activities", icon: Sparkles },
  { href: "/map", label: "Map", icon: Map },
  { href: "/itinerary", label: "Itinerary", icon: CalendarDays },
]

export function Navbar() {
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
        <div className="hidden md:flex items-center gap-4">
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label, icon: Icon }: (typeof NAV_LINKS)[number]) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-2.5 text-base font-semibold rounded-xl transition-colors",
                  pathname === href
                    ? transparent
                      ? "text-emerald-300"
                      : "text-emerald-600"
                    : transparent
                    ? "text-white/90 hover:text-white hover:bg-white/10"
                    : "text-stone-700 hover:text-stone-900 hover:bg-stone-100"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>

          <Button
            asChild
            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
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
              {NAV_LINKS.map(({ href, label, icon: Icon }: (typeof NAV_LINKS)[number]) => (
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
