"use client"

import { useRouter, useSearchParams } from "next/navigation"

/** A labelled dropdown in the Stay results bar that updates one query param. */
export function SortSelect({ name, label, value, options }: { name: string; label: string; value: string; options: { value: string; label: string }[] }) {
  const router = useRouter()
  const params = useSearchParams()
  return (
    <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
      <span className="text-stone-500">{label}:</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          const q = new URLSearchParams(params.toString())
          if (e.target.value) q.set(name, e.target.value)
          else q.delete(name)
          router.push(q.size ? `/accommodations?${q}` : "/accommodations")
        }}
        className="bg-transparent font-semibold text-stone-800 focus:outline-none"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}
