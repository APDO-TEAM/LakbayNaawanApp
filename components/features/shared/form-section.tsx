import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

/**
 * A lettered/numbered form card — "A Basic Information", "2 Location" — used by
 * the admin Add Accommodation and public registration forms (Revision Report v2 §6.1/6.2).
 */
export function FormSection({
  badge,
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  badge: string
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">
          {badge}
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-stone-900">
            {Icon && <Icon className="h-4 w-4 text-emerald-700" />}
            {title}
          </h2>
          {description && <p className="text-xs text-stone-500 mt-0.5">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
