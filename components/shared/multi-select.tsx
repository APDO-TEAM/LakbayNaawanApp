"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A checklist dropdown with removable tags (#240): pick several options, optionally searching them.
 * Keyboard: the trigger opens it, each option is a checkbox, Escape closes it.
 */
export function MultiSelect({ id, label, options, value, onChange, placeholder, searchable = false, maxTags = 3 }: {
  id: string
  label: string
  options: { value: string; label: string }[]
  value: string[]
  onChange: (v: string[]) => void
  placeholder: string
  searchable?: boolean
  maxTags?: number
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc) }
  }, [open])

  const byValue = new Map(options.map((o) => [o.value, o.label]))
  const shown = options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase()))
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <div ref={box} className="relative">
      <div role="group" aria-label={label} className="flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5">
        {value.slice(0, maxTags).map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
            {byValue.get(v) ?? v}
            <button type="button" aria-label={`Remove ${byValue.get(v) ?? v}`} onClick={() => toggle(v)} className="rounded-full text-emerald-700 hover:text-red-600"><X className="h-3 w-3" /></button>
          </span>
        ))}
        {value.length > maxTags && <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">+{value.length - maxTags} more</span>}
        <button id={id} type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
          className="ml-auto flex flex-1 items-center justify-end gap-2 text-left text-sm text-stone-500">
          {value.length === 0 && <span className="flex-1">{placeholder}</span>}
          <ChevronDown className="h-4 w-4 shrink-0" />
        </button>
      </div>
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
          {searchable && (
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" aria-label={`Search ${label}`} className="h-9 w-full rounded-lg border border-stone-200 pl-9 pr-3 text-sm" />
            </div>
          )}
          <ul role="listbox" aria-label={label} aria-multiselectable className="max-h-64 space-y-0.5 overflow-y-auto">
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-stone-400">No matches</li>}
            {shown.map((o) => {
              const on = value.includes(o.value)
              return (
                <li key={o.value} role="option" aria-selected={on}>
                  <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm", on ? "bg-emerald-50 text-emerald-950" : "hover:bg-stone-50")}>
                    <input type="checkbox" checked={on} onChange={() => toggle(o.value)} className="sr-only" />
                    <span aria-hidden className={cn("flex h-4 w-4 items-center justify-center rounded border", on ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300")}>{on && <Check className="h-3 w-3" />}</span>
                    {o.label}
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
