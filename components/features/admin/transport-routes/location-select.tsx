"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDown, Search } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * A searchable checklist of locations that opens and closes (#405). Closed, it shows how many are
 * selected and their names; opening it again keeps them ticked. Clicking outside, Escape or Done closes it.
 */
export function LocationSelect({ id, title, spots, value, onChange }: {
  id: string
  title: string
  spots: { id: string; name: string }[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const close = (focus = false) => { setOpen(false); setQ(""); if (focus) trigger.current?.focus() }

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setQ("") } }
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [open])

  const shown = spots.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
  const names = spots.filter((s) => value.includes(s.id)).map((s) => s.name).join(", ")
  const toggle = (sid: string) => onChange(value.includes(sid) ? value.filter((x) => x !== sid) : [...value, sid])

  return (
    <div
      ref={box} role="group" aria-label={title} className="relative min-w-0"
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); close(true) } }}
      // Tabbing past the list closes it
      onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close() }}
    >
      <p className="mb-1.5 text-sm font-semibold text-stone-900">{title} <span className="text-red-500">*</span></p>
      <button
        ref={trigger} id={id} type="button" aria-expanded={open} aria-controls={open ? panelId : undefined}
        aria-label={`${title}: ${value.length} selected`}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn("flex h-11 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-sm", open ? "border-[#115C35] ring-2 ring-[#115C35]/15" : "border-stone-200 hover:border-stone-300")}
      >
        {value.length > 0 && <span className="shrink-0 rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#115C35]">{value.length} selected</span>}
        <span title={names || undefined} className={cn("min-w-0 flex-1 truncate", names ? "text-[#202520]" : "text-stone-500")}>{names || "Select locations"}</span>
        <ChevronDown aria-hidden className={cn("h-4 w-4 shrink-0 text-stone-500 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={panelId} className="absolute inset-x-0 z-30 mt-1 rounded-xl border border-stone-200 bg-white shadow-lg">
          <div className="relative border-b border-stone-100 p-2">
            <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search locations…" aria-label={`Search ${title}`}
              onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} // never submits the form
              className="h-9 w-full rounded-lg border border-stone-200 pl-8 pr-2 text-sm"
            />
          </div>
          <ul className="max-h-56 space-y-0.5 overflow-y-auto p-2">
            {shown.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-[#E8F5EE]">
                  <input type="checkbox" checked={value.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 shrink-0 accent-[#115C35]" />
                  {s.name}
                </label>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2 py-2 text-sm text-stone-500">No locations match.</li>}
          </ul>
          <div className="flex items-center justify-between border-t border-stone-100 px-3 py-2 text-sm">
            <button type="button" disabled={!value.length} onClick={() => onChange([])} className="font-medium text-stone-600 hover:text-stone-900 disabled:opacity-40">Clear</button>
            <button type="button" onClick={() => close(true)} className="font-semibold text-[#115C35] hover:underline">Done</button>
          </div>
        </div>
      )}
    </div>
  )
}
