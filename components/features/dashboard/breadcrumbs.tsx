"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, Home } from "lucide-react"
import { cn } from "@/lib/utils"

const SEGMENT_LABELS: Record<string, string> = {
  admin: "Admin",
  manager: "Manager",
  destinations: "Tourist Spots",
  visitors: "Visitor Records",
  reports: "Reports",
  "qr-codes": "QR Codes",
  users: "Users",
  settings: "Settings",
  spot: "My Spot",
  feedback: "Feedback",
}

function formatSegment(segment: string): string {
  return (
    SEGMENT_LABELS[segment] ??
    segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  )
}

// Dynamic ID segments (e.g. cuid) have no page of their own — only their
// child route (like /edit) resolves. Treat them as unclickable labels.
function isDynamicIdSegment(segment: string): boolean {
  return /^[a-z0-9]{20,}$/i.test(segment)
}

export function Breadcrumbs() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)

  if (segments.length <= 1) return null

  const crumbs = segments.map((seg: string, i: number) => ({
    label: formatSegment(seg),
    href: "/" + segments.slice(0, i + 1).join("/"),
    isLast: i === segments.length - 1,
    isLinkable: !isDynamicIdSegment(seg),
  }))

  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-stone-500">
        <li>
          <Link
            href="/"
            className="flex items-center hover:text-stone-900 transition-colors"
            aria-label="Home"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
        </li>
        {crumbs.map(({ label, href, isLast, isLinkable }) => (
          <li key={href} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-stone-300" />
            {isLast || !isLinkable ? (
              <span className={cn(isLast && "font-medium text-stone-900")}>{label}</span>
            ) : (
              <Link
                href={href}
                className="hover:text-stone-900 transition-colors"
              >
                {label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
