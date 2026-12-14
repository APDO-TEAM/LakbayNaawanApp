import Link from "next/link"
import { Search } from "lucide-react"
import { FilterSelect } from "@/components/shared/filter-select"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { VISIT_TYPES, VISIT_TYPE_LABELS, type VisitType } from "@/lib/validations/visitor-log.schema"

export type VisitorRecordsParams = { search?: string; source?: string; establishment?: string; visitType?: string; page?: string }

const TYPE_STYLE: Record<VisitType, string> = {
  TOURIST_SPOT: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ACCOMMODATION: "bg-blue-50 text-blue-700 border-blue-200",
  BOTH: "bg-orange-50 text-orange-700 border-orange-200",
}

export function VisitTypeBadge({ type }: { type: string }) {
  const t = (VISIT_TYPES as readonly string[]).includes(type) ? (type as VisitType) : "TOURIST_SPOT"
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold", TYPE_STYLE[t])}>
      {VISIT_TYPE_LABELS[t]}
    </span>
  )
}

/**
 * Search, All Establishments, All Visit Types and All | QR | Manual — the one
 * Visitor Records toolbar for Admin and Manager (Revision Report v3 §10.3).
 */
export function VisitorRecordsToolbar({ basePath, params, establishments }: {
  basePath: string
  params: VisitorRecordsParams
  establishments: { value: string; label: string }[]
}) {
  function href(overrides: Partial<VisitorRecordsParams>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides, page: undefined }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return p.size ? `${basePath}?${p}` : basePath
  }
  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
      <form className="relative flex-1 lg:max-w-sm" action={basePath} method="GET">
        {params.source && <input type="hidden" name="source" value={params.source} />}
        {params.establishment && <input type="hidden" name="establishment" value={params.establishment} />}
        {params.visitType && <input type="hidden" name="visitType" value={params.visitType} />}
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <Input name="search" placeholder="Search by name or residence…" defaultValue={params.search ?? ""} className="pl-9" />
      </form>
      {establishments.length > 1 && (
        <FilterSelect param="establishment" label="Establishment" value={params.establishment ?? ""} className="h-10 lg:w-64"
          options={[{ value: "", label: "All Establishments" }, ...establishments]} />
      )}
      <FilterSelect param="visitType" label="Visit type" value={params.visitType ?? ""} className="h-10 lg:w-48"
        options={[{ value: "", label: "All Visit Types" }, ...VISIT_TYPES.map((t) => ({ value: t, label: VISIT_TYPE_LABELS[t] }))]} />
      <div className="flex gap-2">
        {[{ label: "All", value: "" }, { label: "QR", value: "QR" }, { label: "Manual", value: "MANUAL" }].map(({ label, value }) => (
          <Link
            key={label}
            href={href({ source: value || undefined })}
            aria-current={(params.source ?? "") === value ? "page" : undefined}
            className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
              (params.source ?? "") === value
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  )
}
