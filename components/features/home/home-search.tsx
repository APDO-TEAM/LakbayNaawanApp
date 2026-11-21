"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The homepage's minimal search (#244): a translucent field under the navigation that searches the
 * published tourist spots as you type — names, categories and barangays — and opens the chosen spot.
 * Enter with no pick goes to the full search results.
 */
export function HomeSearch({ spots }: { spots: { name: string; slug: string; category: string | null; barangay: string | null }[] }) {
  const router = useRouter()
  const id = useId()
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const term = q.trim().toLowerCase()
  const results = term ? spots.filter((s) => `${s.name} ${s.category ?? ""} ${s.barangay ?? ""}`.toLowerCase().includes(term)).slice(0, 6) : []

  function go(slug?: string) {
    if (slug) router.push(`/destinations/${slug}`)
    else if (term) router.push(`/search?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <form role="search" aria-label="Search destinations" className="relative w-full max-w-sm"
      onSubmit={(e) => { e.preventDefault(); go(results[active]?.slug) }}>
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-white" />
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
          if (e.key === "Escape") setOpen(false)
        }}
        role="combobox" aria-expanded={open && !!term} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-label="Search destination" placeholder="Search destination..."
        className="h-11 w-full rounded-full border border-white/50 bg-white/10 pl-10 pr-4 text-sm text-white placeholder:text-white/80 backdrop-blur-md outline-none transition focus:border-white focus:bg-white/20"
      />
      {open && term && (
        <ul id={`${id}-list`} role="listbox" aria-label="Destinations found" className="absolute left-0 right-0 top-12 z-30 overflow-hidden rounded-2xl border border-white/60 bg-white/95 py-1 shadow-xl backdrop-blur">
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-stone-500">No destinations found for “{q.trim()}”</li>
          ) : results.map((s, i) => (
            <li key={s.slug} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(s.slug)}
                className={cn("flex w-full flex-col px-4 py-2 text-left", i === active ? "bg-emerald-50" : "hover:bg-stone-50")}>
                <span className="text-sm font-semibold text-stone-900">{s.name}</span>
                <span className="text-xs text-stone-500">{[s.category, s.barangay && `Brgy. ${s.barangay}`].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
