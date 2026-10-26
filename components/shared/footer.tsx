import Link from "next/link"
import { Globe, Share2, Mail } from "lucide-react"
import { Logo } from "@/components/shared/logo"
import { Separator } from "@/components/ui/separator"

const EXPLORE_LINKS = [
  { href: "/destinations", label: "Tourist Spots" },
  { href: "/map", label: "Interactive Map" },
  { href: "/itinerary", label: "Itinerary Builder" },
  { href: "/travel-guide", label: "Getting to Naawan" },
]

const VISIT_LINKS = [
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/scan", label: "QR Check-in" },
  { href: "/feedback", label: "Leave Feedback" },
  { href: "/safety", label: "Safety & Emergency" },
  { href: "/register", label: "Register Your Establishment" },
]

const CONNECT_LINKS = [
  { href: "/about", label: "About Naawan Tourism" },
  { href: "/contact", label: "Contact Us" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
]

export function Footer() {
  return (
    <footer className="bg-stone-900 text-stone-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <Logo variant="light" />
            <p className="mt-4 text-base leading-relaxed text-stone-400 max-w-xs">
              Discover the gems of Naawan — pristine beaches, lush mountains, and rich cultural
              heritage in the heart of Misamis Oriental.
            </p>
            <div className="mt-6 flex gap-3">
              <a
                href="https://www.facebook.com/naawantourism"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook Page"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-800 text-stone-400 hover:bg-emerald-700 hover:text-white transition-colors"
              >
                <Globe className="h-4 w-4" />
              </a>
              <a
                href="/contact"
                aria-label="Contact Us"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-800 text-stone-400 hover:bg-emerald-700 hover:text-white transition-colors"
              >
                <Share2 className="h-4 w-4" />
              </a>
              <a
                href="mailto:tourism@naawan.gov.ph"
                aria-label="Email"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-800 text-stone-400 hover:bg-emerald-700 hover:text-white transition-colors"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-white mb-4">Explore</h3>
            <ul className="space-y-3">
              {EXPLORE_LINKS.map(({ href, label }: { href: string; label: string }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-base text-stone-400 hover:text-white transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-base font-bold text-white mb-4">Visit</h3>
            <ul className="space-y-3">
              {VISIT_LINKS.map(({ href, label }: { href: string; label: string }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-base text-stone-400 hover:text-white transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-base font-bold text-white mb-4">Connect</h3>
            <ul className="space-y-3">
              {CONNECT_LINKS.map(({ href, label }: { href: string; label: string }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-base text-stone-400 hover:text-white transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Separator className="my-10 bg-stone-800" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-base text-stone-500">
          <p>
            &copy; {new Date().getFullYear()} LakbayNaawan. Powered by the Naawan Tourism Office.
          </p>
          <p className="text-sm">
            Naawan, Misamis Oriental, Philippines
          </p>
        </div>
      </div>
    </footer>
  )
}
