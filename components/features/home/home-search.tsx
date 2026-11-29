"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export type SearchKind = "spot" | "dining" | "stay"
export interface SearchItem { kind: SearchKind; name: string; href: string; detail: string | null }

const GROUPS: { kind: SearchKind; label: string }[] = [
  { kind: "spot", label: "Tourist Spots" },
  { kind: "dining", label: "Dining" },
  { kind: "stay", label: "Accommodation" },
]
const FILTERS = [{ value: "all", label: "All" }, ...GROUPS.map((g) => ({ value: g.kind, label: g.label }))] as const

/**
 * The homepage search (#244, #309–#311): centred under Plan My Itinerary, it finds published tourist spots,
 * dining places and accommodations as you type (names, types and barangays), grouped under their category,
 * and opens the chosen one. The dropdown on the right narrows it to one category; All is the default.
 */
export function HomeSearch({ items }: { items: SearchItem[] }) {
  const router = useRouter()
  const id = useId()
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<"all" | SearchKind>("all")
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const term = q.trim().toLowerCase()
  const matches = term
    ? items.filter((s) => (filter === "all" || s.kind === filter) && `${s.name} ${s.detail ?? ""}`.toLowerCase().includes(term))
    : []
  // Up to 4 per category with All, 8 for one category
  const groups = GROUPS.filter((g) => filter === "all" || g.kind === filter)
    .map((g) => ({ ...g, items: matches.filter((m) => m.kind === g.kind).slice(0, filter === "all" ? 4 : 8) }))
    .filter((g) => g.items.length > 0)
  const flat = groups.flatMap((g) => g.items)
  const label = FILTERS.find((f) => f.value === filter)!.label

  function go(item?: SearchItem) {
    if (item) router.push(item.href)
    else if (term) router.push(`/search?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <form role="search" aria-label="Search Naawan" className="relative w-full"
      onSubmit={(e) => { e.preventDefault(); go(flat[active]) }}>
      {/* #382: semi-transparent charcoal, 12px blur, a thin white border; white text and icons */}
      <div className="flex h-14 w-full items-center rounded-full border border-white/30 bg-[rgba(32,37,37,0.65)] shadow-lg backdrop-blur-[12px] transition focus-within:border-white/60">
        <Search aria-hidden className="ml-5 h-5 w-5 shrink-0 text-white" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)) }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            if (e.key === "Escape") setOpen(false)
          }}
          role="combobox" aria-expanded={open && !!term} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-label="Search destination" placeholder="Search destination..."
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-white placeholder:text-white/85 outline-none"
        />
        {/* #311: category filter on the right; #382: its list in off-white with light green selection */}
        <Select value={filter} onValueChange={(v) => { setFilter(v as typeof filter); setActive(0) }}>
          <SelectTrigger aria-label="Search in" className="mr-2 h-10 w-[8.5rem] shrink-0 rounded-full border-0 border-l border-white/40 bg-transparent pl-3 text-sm font-semibold text-white shadow-none focus:ring-0 sm:w-40 [&>svg]:text-white [&>svg]:opacity-100">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl border-stone-200 bg-[#F5F6F5] text-[#202520]">
            {FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value} className="cursor-pointer focus:bg-[#E8F5EE] focus:text-[#115C35] data-[state=checked]:bg-[#E8F5EE] data-[state=checked]:font-semibold data-[state=checked]:text-[#115C35]">{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {open && term && (
        <div id={`${id}-list`} role="listbox" aria-label="Search results"
          className="absolute left-0 right-0 top-16 z-30 max-h-[60vh] overflow-y-auto rounded-2xl border border-stone-200 bg-[#F5F6F5] py-1 text-left shadow-xl">
          {groups.length === 0 ? (
            <p className="px-4 py-3 text-sm text-stone-500">No {filter === "all" ? "results" : label.toLowerCase()} found for “{q.trim()}”</p>
          ) : groups.map((g) => (
            <div key={g.kind} role="group" aria-label={g.label}>
              <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[#115C35]">{g.label}</p>
              {g.items.map((s) => {
                const i = flat.indexOf(s)
                return (
                  <div key={s.href} role="option" aria-selected={i === active}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(s)}
                      className={cn("flex w-full flex-col px-4 py-2 text-left", i === active ? "bg-[#E8F5EE]" : "hover:bg-[#E8F5EE]")}>
                      <span className="text-sm font-semibold text-[#202520]">{s.name}</span>
                      {s.detail && <span className="text-xs text-stone-500">{s.detail}</span>}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </form>
  )
}
