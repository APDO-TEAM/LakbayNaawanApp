import Image from "next/image"
import Link from "next/link"
import { Search, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/** Title row of a Tourist Account page (#177). */
export function AccountPageHeader({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white"><Icon className="h-5 w-5" /></span>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
          <p className="text-sm text-stone-500">{description}</p>
        </div>
      </div>
      {children}
    </div>
  )
}

/** Search above an establishment list, with the list's own filters (#177 §12). Plain GET form. */
export function AccountSearchBar({ action, placeholder, search, filters }: {
  action: string
  placeholder: string
  search?: string
  filters?: { name: string; label: string; value?: string; options: { value: string; label: string }[] }[]
}) {
  return (
    <form action={action} method="GET" role="search" className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <label className="relative flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input name="search" defaultValue={search} placeholder={placeholder} className="h-11 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" />
      </label>
      {filters?.map((f) => (
        <select key={f.name} name={f.name} aria-label={f.label} defaultValue={f.value ?? ""} className="h-11 rounded-xl border border-stone-200 bg-white px-3 text-sm sm:w-48">
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ))}
      <button type="submit" className="h-11 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800">Search</button>
    </form>
  )
}

/** Photo card that opens a place inside the Tourist Account. */
export function AccountPlaceCard({ href, name, image, badge, lines, fallbackIcon: Fallback, action }: {
  href: string; name: string; image: string | null; badge?: string | null; lines: React.ReactNode[]; fallbackIcon: LucideIcon; action?: React.ReactNode
}) {
  return (
    <article aria-label={name} className="group relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <Link href={href} aria-label={name} className="absolute inset-0 z-0" />
      <div className="pointer-events-none relative aspect-[16/10] bg-stone-100">
        {image ? <Image src={image} alt={name} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 33vw, 25vw" className="object-cover transition-transform duration-300 group-hover:scale-105" />
          : <div className="absolute inset-0 flex items-center justify-center"><Fallback className="h-10 w-10 text-stone-300" /></div>}
        {badge && <span className="absolute left-3 top-3 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white">{badge}</span>}
      </div>
      {action && <div className="absolute right-3 top-3 z-10">{action}</div>}
      <div className="pointer-events-none p-4">
        <h3 className="font-bold leading-tight text-stone-900 group-hover:text-emerald-700">{name}</h3>
        {lines.map((l, i) => <div key={i} className={cn("text-sm text-stone-500", i === 0 ? "mt-1" : "mt-0.5")}>{l}</div>)}
      </div>
    </article>
  )
}

export const cardGrid = "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
