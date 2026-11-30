import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { pageItems } from "@/lib/utils/page-items"
import { cn } from "@/lib/utils"

const BOX = "inline-flex h-9 items-center justify-center gap-1 rounded-lg border text-sm font-semibold"
const IDLE = "border-stone-200 bg-white text-stone-700 hover:bg-[#E8F5EE]"

type Target = { href: (page: number) => string; onPage?: never } | { onPage: (page: number) => void; href?: never }

/**
 * The system's compact pagination (#405): Previous 1 2 3 … 36 Next, with what's being shown beside it.
 * Give `href` for pages in the address, or `onPage` for a list paged on the screen. The page numbers show
 * only when there's more than one page.
 */
export function Pagination({ page, totalPages, total, pageSize, noun = ["result", "results"], className, children, ...target }: {
  page: number
  totalPages: number
  /** With pageSize: "Showing 1–10 of 43 routes" */
  total?: number
  pageSize?: number
  noun?: [one: string, many: string]
  className?: string
  /** Shown on the left instead of the "Showing…" text */
  children?: React.ReactNode
} & Target) {
  const last = Math.max(1, totalPages)
  const current = Math.min(Math.max(1, Math.floor(page) || 1), last)
  const summary = children ?? (total != null && pageSize != null && total > 0
    ? <p>Showing {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, total)} of {total.toLocaleString()} {total === 1 ? noun[0] : noun[1]}</p>
    : null)
  if (last === 1 && !summary) return null

  const go = (n: number, label: string, content: React.ReactNode, cls: string, disabled = false, isCurrent = false) => {
    const props = { "aria-label": label, "aria-current": isCurrent ? ("page" as const) : undefined, className: cn(BOX, cls, disabled && "opacity-40") }
    if (target.onPage) return <button type="button" {...props} disabled={disabled} onClick={() => target.onPage(n)}>{content}</button>
    if (disabled) return <span {...props} role="link" aria-disabled>{content}</span>
    return <Link {...props} href={target.href(n)}>{content}</Link>
  }

  return (
    <nav aria-label="Pages" className={cn("mt-4 flex flex-wrap items-center gap-3 text-sm text-stone-600", summary ? "justify-between" : "justify-center", className)}>
      {summary}
      {last > 1 && (
        <ul className="flex flex-wrap items-center gap-1">
          <li>{go(current - 1, "Previous page", <><ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline">Previous</span></>, cn(IDLE, "px-2 sm:pr-3"), current === 1)}</li>
          {pageItems(current, last).map((n, i) => (
            <li key={n === "gap" ? `gap-${i}` : n}>
              {n === "gap"
                ? <span aria-hidden className="inline-flex h-9 w-5 items-center justify-center text-stone-400">…</span>
                : go(n, `Page ${n}`, n, cn("min-w-8 px-2 sm:min-w-9", n === current ? "border-[#115C35] bg-[#115C35] text-white" : IDLE), false, n === current)}
            </li>
          ))}
          <li>{go(current + 1, "Next page", <><span className="hidden sm:inline">Next</span><ChevronRight className="h-4 w-4" /></>, cn(IDLE, "px-2 sm:pl-3"), current === last)}</li>
        </ul>
      )}
    </nav>
  )
}
