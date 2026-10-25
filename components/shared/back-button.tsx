import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The one "← Back to …" button used across Public, Admin and Manager pages,
 * always at the upper-left (Revision Report v3 §1.1 — replaces breadcrumbs).
 */
export function BackButton({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm transition hover:border-emerald-300 hover:bg-stone-50 hover:text-emerald-800",
        className
      )}
    >
      <ArrowLeft className="h-4 w-4" />
      Back to {label}
    </Link>
  )
}
