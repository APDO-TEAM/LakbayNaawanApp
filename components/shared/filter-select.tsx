"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * White rounded dropdown with a leading icon that updates one URL param — the
 * hero / results-bar filters on Destinations and Dining (Revision Report v2 §9 concepts).
 */
export function FilterSelect({
  param,
  label,
  value,
  options,
  icon,
  prefix,
  className,
}: {
  param: string
  label: string
  value: string
  options: { value: string; label: string }[]
  icon?: React.ReactNode
  /** Shown before the value, e.g. "Sort by:" */
  prefix?: string
  className?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  return (
    <label className={cn("relative flex h-12 items-center gap-2 rounded-xl bg-white pl-4 pr-9 text-sm shadow-sm ring-1 ring-stone-200/60", className)}>
      {icon}
      {prefix && <span className="text-stone-500 whitespace-nowrap">{prefix}</span>}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const q = new URLSearchParams(params.toString())
          if (e.target.value) q.set(param, e.target.value)
          else q.delete(param)
          q.delete("page")
          router.push(q.size ? `${pathname}?${q}` : pathname)
        }}
        className="w-full cursor-pointer appearance-none bg-transparent pr-1 font-semibold text-stone-800 focus:outline-none"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-stone-500" />
    </label>
  )
}
