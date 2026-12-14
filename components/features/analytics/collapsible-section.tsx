import { ChevronDown } from "lucide-react"

/**
 * A dashboard section that starts collapsed (#327): the title (and a one-line summary) stays visible;
 * the details open when the manager expands it.
 */
export function CollapsibleSection({ title, summary, defaultOpen = false, children }: { title: string; summary?: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-2xl border border-stone-200 bg-white">
      <summary aria-label={title} className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-base font-bold text-stone-900">{title}</span>
          {summary && <span className="block text-xs text-stone-500">{summary}</span>}
        </span>
        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <span className="group-open:hidden">Show</span><span className="hidden group-open:inline">Hide</span>
          <ChevronDown aria-hidden className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="space-y-4 border-t border-stone-100 p-4 sm:p-5">{children}</div>
    </details>
  )
}
