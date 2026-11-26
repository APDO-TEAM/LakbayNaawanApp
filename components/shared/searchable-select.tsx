"use client"

import { useId, useRef, useState } from "react"
import { Check, ChevronDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A dropdown you can type into to narrow the list (#324). Only an item from the list can be chosen —
 * typing alone never becomes the value.
 */
export function SearchableSelect({ id, label, options, value, onChange, placeholder = "Select…", invalid }: {
  id: string
  label: string
  options: readonly string[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
  invalid?: boolean
}) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const shown = options.filter((o) => !q || o.toLowerCase().includes(q.toLowerCase()))
  const pick = (v: string) => { onChange(v); setQ(""); setOpen(false) }

  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setOpen(false); setQ("") } }}>
      <div className={cn("flex h-11 items-center rounded-xl border bg-white px-3", invalid ? "border-red-400" : "border-input", open && "ring-2 ring-emerald-500")}>
        <Search aria-hidden className="mr-2 h-4 w-4 shrink-0 text-stone-400" />
        <input ref={input} id={id} role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-invalid={invalid || undefined}
          value={open ? q : value} placeholder={value || placeholder} autoComplete="off"
          onFocus={() => { setOpen(true); setActive(0) }}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0) }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)) }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            if (e.key === "Enter" && open) { e.preventDefault(); if (shown[active]) pick(shown[active]) }
            if (e.key === "Escape") { setOpen(false); setQ("") }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-stone-500" />
        <button type="button" tabIndex={-1} aria-label={`Show ${label} list`} onClick={() => { setOpen((o) => !o); input.current?.focus() }} className="text-stone-500">
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
      {open && (
        <ul id={listId} role="listbox" aria-label={label} className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-lg">
          {shown.length === 0 ? <li className="px-3 py-2 text-sm text-stone-500">No match. Choose from the list.</li> : shown.map((o, i) => (
            <li key={o} role="option" aria-selected={o === value} tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
              className={cn("flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm", i === active ? "bg-emerald-50" : "hover:bg-stone-50")}>
              {o}{o === value && <Check className="h-4 w-4 text-emerald-700" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
