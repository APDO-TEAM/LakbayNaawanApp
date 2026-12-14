import Link from "next/link"
import { Logo } from "@/components/shared/logo"

// Minimal footer (#273): logo, name and a short tagline with the essential links, then the copyright
// and location. Everything else (tourist spots, the map, QR check-in, feedback, safety, register…) is
// reached from the navigation and its own pages.
const LINKS = [
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
]

export function Footer() {
  return (
    <footer className="bg-stone-900 text-stone-400">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo variant="light" />
            <p className="mt-2 text-sm text-stone-400">Discover, explore, and experience Naawan.</p>
          </div>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="text-sm font-medium text-stone-200 transition-colors hover:text-emerald-400">{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-5 flex flex-col gap-1 border-t border-stone-800 pt-4 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} LakbayNaawan. All rights reserved.</p>
          <p>Naawan, Misamis Oriental, Philippines</p>
        </div>
      </div>
    </footer>
  )
}
